import 'server-only';
import { withTransaction } from '@/server/db/pool';
import { badRequest, conflict, notFound } from '@/server/http/errors';
import { emitOrderChanged } from './orders.events';
import {
  ordersRepository,
  type NewOrderItem,
  type OrderRow,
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

/** Tells the connected mobile apps (live status stream) that an order was created or changed. */
const notifyChange = ([order]: OrderRow[]) => {
  if (!order) return;
  emitOrderChanged({
    id: order.id,
    device_id: order.device_id,
    status: order.status,
    updated_at: order.updated_at,
  });
};

export const ordersService = {
  list: () => ordersRepository.findAll(),
  getById: (id: number) => ordersRepository.findById(id),
  statusesByDevice: (deviceId: string) => ordersRepository.findStatusesByDevice(deviceId),

  create: async ({ items, ...customer }: CreateOrderInput) => {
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
      const id = await ordersRepository.insert(tx, { ...customer, total }, orderItems);
      return ordersRepository.findById(id, tx);
    });
    // After the commit, so a listener never hears about an order that was rolled back.
    notifyChange(rows);
    return rows;
  },

  updateStatus: async (id: number, status: OrderStatus) => {
    const { rows, changed } = await withTransaction(async (tx) => {
      const current = await ordersRepository.lockStatus(tx, id);
      if (!current) throw notFound(`Order id: ${id} does not exist`);

      const changed = current !== status;
      if (changed) {
        if (FINAL_STATUSES.includes(current)) {
          throw badRequest(`The order is already ${current} and cannot change`);
        }
        if (status === 'cancelled') await ordersRepository.restoreStock(tx, id);
        await ordersRepository.updateStatus(tx, id, status);
      }
      return { rows: await ordersRepository.findById(id, tx), changed };
    });
    if (changed) notifyChange(rows);
    return rows;
  },
};
