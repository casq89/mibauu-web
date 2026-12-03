import 'server-only';
import { withTransaction } from '@/server/db/pool';
import { badRequest, conflict, notFound } from '@/server/http/errors';
import {
  createAttempt,
  newAccessToken,
  toCustomerOrder,
} from '@/server/modules/payments/payments.service';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import { getWompiConfig } from '@/server/modules/payments/wompi';
import { notifyOrderChange } from './orders.events';
import {
  ordersRepository,
  type NewOrderItem,
  type ProductForOrder,
} from './orders.repository';
import {
  FINAL_STATUSES,
  type CreateOrderInput,
  type OrderStatus,
} from './orders.schemas';

// Rules:
// - Creating an order subtracts the stock of all its products in one transaction; if a
//   product is missing, disabled or short on stock, nothing is created.
// - A new order is `awaiting_payment` with its first Wompi checkout link; the payments module
//   moves it to `pending` when paid, or cancels it when the link expires unpaid.
// - Prices are copied at purchase time; promotions apply their percentage discount (the
//   same rule the dashboard and the app show).
// - Cancelling gives the stock back. `delivered` and `cancelled` are final.
// Single-record responses are arrays, like the rest of the API.

const roundMoney = (value: number) => Math.round(value * 100) / 100;

/** Price the customer pays per unit. */
const unitPriceOf = (product: ProductForOrder) =>
  product.promotion ? roundMoney((product.price * (100 - product.disccount)) / 100) : product.price;

/** Same product sent twice -> one line with the summed quantity. */
const mergeItems = (items: CreateOrderInput['items']) => {
  const quantities = new Map<number, number>();
  for (const { product_id, quantity } of items) {
    quantities.set(product_id, (quantities.get(product_id) ?? 0) + quantity);
  }
  return [...quantities].map(([product_id, quantity]) => ({ product_id, quantity }));
};

export const ordersService = {
  list: () => ordersRepository.findAll(),
  getById: (id: number) => ordersRepository.findById(id),
  statusesByDevice: (deviceId: string) => ordersRepository.findStatusesByDevice(deviceId),

  /**
   * Places an order from the app. The response is the app's view of it plus `access_token`,
   * returned only here: the app needs it to read, retry or cancel the order later.
   */
  create: async ({ items, ...customer }: WithCustomer<CreateOrderInput>) => {
    getWompiConfig(); // 503 before touching the stock if payments cannot work
    const access = newAccessToken();

    const rows = await withTransaction(async (tx) => {
      const lines = mergeItems(items);
      const products = await ordersRepository.lockProducts(
        tx,
        lines.map((line) => line.product_id)
      );
      const byId = new Map(products.map((product) => [product.id, product]));

      const orderItems: NewOrderItem[] = lines.map(({ product_id, quantity }) => {
        const product = byId.get(product_id);
        if (!product || !product.enable) {
          throw badRequest(`Product id: ${product_id} is not available`);
        }
        if (product.stock < quantity) {
          throw conflict(`Not enough stock for "${product.name}" (available: ${product.stock})`);
        }
        const unit_price = unitPriceOf(product);
        return {
          product_id,
          product_name: product.name,
          original_price: product.price,
          unit_price,
          quantity,
          subtotal: roundMoney(unit_price * quantity),
        };
      });

      for (const item of orderItems) {
        await ordersRepository.subtractStock(tx, item.product_id, item.quantity);
      }
      const total = roundMoney(orderItems.reduce((sum, item) => sum + item.subtotal, 0));
      const id = await ordersRepository.insert(
        tx,
        { ...customer, total, status: 'awaiting_payment', access_token_hash: access.hash },
        orderItems
      );
      await createAttempt(tx, { id, total });
      return ordersRepository.findById(id, tx);
    });
    // After the commit, so a listener never hears about an order that was rolled back.
    notifyOrderChange(rows);
    return rows.map((order) => ({ ...toCustomerOrder(order), access_token: access.token }));
  },

  /** Dashboard: staff move paid orders along; unpaid ones are handled by the payments module. */
  updateStatus: async (id: number, status: OrderStatus) => {
    const { rows, changed } = await withTransaction(async (tx) => {
      const current = await ordersRepository.lockStatus(tx, id);
      if (!current) throw notFound(`Order id: ${id} does not exist`);

      const changed = current !== status;
      if (changed) {
        if (FINAL_STATUSES.includes(current)) {
          throw badRequest(`The order is already ${current} and cannot change`);
        }
        if (current === 'awaiting_payment') {
          throw badRequest('The order is awaiting payment and cannot change');
        }
        if (status === 'cancelled') await ordersRepository.restoreStock(tx, id);
        await ordersRepository.updateStatus(tx, id, status);
      }
      return { rows: await ordersRepository.findById(id, tx), changed };
    });
    if (changed) notifyOrderChange(rows);
    return rows;
  },
};
