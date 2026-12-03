import 'server-only';
import { query, type Queryable } from '@/server/db/pool';
import type { PaymentStatus } from '@/server/modules/payments/payments.schemas';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import type { CreateOrderInput, OrderStatus } from './orders.schemas';

export type OrderItemRow = {
  id: number;
  /** null when the product was deleted after the purchase. */
  product_id: number | null;
  product_name: string;
  original_price: number;
  unit_price: number;
  quantity: number;
  subtotal: number;
};

/** A Wompi payment attempt of an order (dates come as ISO strings from json_build_object). */
export type OrderPaymentRow = {
  id: number;
  /** Wompi environment: 'test' (sandbox) or 'prod'. */
  environment: 'test' | 'prod';
  reference: string;
  status: PaymentStatus;
  amount_in_cents: number;
  transaction_id: string | null;
  payment_method_type: string | null;
  status_message: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

export type OrderRow = {
  id: number;
  device_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
  status: OrderStatus;
  total: number;
  created_at: Date;
  updated_at: Date;
  items: OrderItemRow[];
  /** Payment attempts, oldest first (empty for orders placed before payments existed). */
  payments: OrderPaymentRow[];
};

/** Product fields needed to price an order and check its stock. */
export type ProductForOrder = {
  id: number;
  name: string;
  price: number;
  stock: number;
  promotion: boolean;
  disccount: number;
  enable: boolean;
};

/** What the live status stream exposes: no customer data. */
export type OrderStatusRow = Pick<OrderRow, 'id' | 'status' | 'updated_at'>;

export type NewOrderItem = Omit<OrderItemRow, 'id'> & { product_id: number };

// Items and payments are embedded as JSON arrays (NUMERIC becomes a JSON number).
// `access_token_hash` is never selected here.
const SELECT_ORDERS = `
  SELECT o.id, o.device_id, o.first_name, o.last_name, o.email, o.phone, o.address, o.city,
         o.notes, o.status, o.total, o.created_at, o.updated_at,
         COALESCE(
           (SELECT json_agg(json_build_object(
                     'id', p.id,
                     'environment', p.environment,
                     'reference', p.reference,
                     'status', p.status,
                     'amount_in_cents', p.amount_in_cents,
                     'transaction_id', p.transaction_id,
                     'payment_method_type', p.payment_method_type,
                     'status_message', p.status_message,
                     'expires_at', p.expires_at,
                     'created_at', p.created_at,
                     'updated_at', p.updated_at
                   ) ORDER BY p.id)
              FROM payment p
             WHERE p.order_id = o.id),
           '[]'::json
         ) AS payments,
         COALESCE(
           (SELECT json_agg(json_build_object(
                     'id', i.id,
                     'product_id', i.product_id,
                     'product_name', i.product_name,
                     'original_price', i.original_price,
                     'unit_price', i.unit_price,
                     'quantity', i.quantity,
                     'subtotal', i.subtotal
                   ) ORDER BY i.id)
              FROM order_item i
             WHERE i.order_id = o.id),
           '[]'::json
         ) AS items
    FROM orders o`;

export const ordersRepository = {
  findAll: () =>
    query<OrderRow>(`${SELECT_ORDERS} ORDER BY o.created_at DESC, o.id DESC`),

  findById: (id: number, db: Queryable = query) =>
    db<OrderRow>(`${SELECT_ORDERS} WHERE o.id = $1`, [id]),

  /** Id and status of every order of a device, newest first. */
  findStatusesByDevice: (deviceId: string) =>
    query<OrderStatusRow>(
      `SELECT id, status, updated_at FROM orders WHERE device_id = $1 ORDER BY id DESC`,
      [deviceId]
    ),

  /** Hash of the token that proves ownership (null for unknown or older orders). */
  findTokenHash: async (id: number) => {
    const rows = await query<{ access_token_hash: string | null }>(
      `SELECT access_token_hash FROM orders WHERE id = $1`,
      [id]
    );
    return rows[0]?.access_token_hash ?? null;
  },

  /** Locks the order row until the transaction ends. */
  lockStatus: async (tx: Queryable, id: number) => {
    const rows = await tx<{ status: OrderStatus }>(
      `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
      [id]
    );
    return rows[0]?.status ?? null;
  },

  /** Locks the products (always in id order, so concurrent orders cannot deadlock). */
  lockProducts: (tx: Queryable, ids: number[]) =>
    tx<ProductForOrder>(
      `SELECT id, name, price, stock, promotion, disccount, enable
         FROM products
        WHERE id = ANY($1::bigint[])
        ORDER BY id
          FOR UPDATE`,
      [ids]
    ),

  subtractStock: (tx: Queryable, productId: number, quantity: number) =>
    tx(`UPDATE products SET stock = stock - $2 WHERE id = $1`, [productId, quantity]),

  /** Gives the stock of every item back (items of deleted products are skipped). */
  restoreStock: (tx: Queryable, orderId: number) =>
    tx(
      `UPDATE products p
          SET stock = p.stock + i.quantity
         FROM order_item i
        WHERE i.order_id = $1 AND i.product_id = p.id`,
      [orderId]
    ),

  insert: async (
    tx: Queryable,
    order: WithCustomer<Omit<CreateOrderInput, 'items'>> & {
      total: number;
      status: OrderStatus;
      access_token_hash: string;
    },
    items: NewOrderItem[]
  ) => {
    const [{ id }] = await tx<{ id: number }>(
      `INSERT INTO orders
         (device_id, first_name, last_name, email, phone, address, city, notes, total,
          status, access_token_hash, customer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [
        order.device_id,
        order.first_name,
        order.last_name,
        order.email,
        order.phone,
        order.address,
        order.city,
        order.notes,
        order.total,
        order.status,
        order.access_token_hash,
        order.customer_id ?? null,
      ]
    );
    await tx(
      `INSERT INTO order_item
         (order_id, product_id, product_name, original_price, unit_price, quantity, subtotal)
       SELECT $1, * FROM unnest($2::bigint[], $3::text[], $4::numeric[], $5::numeric[], $6::int[], $7::numeric[])`,
      [
        id,
        items.map((item) => item.product_id),
        items.map((item) => item.product_name),
        items.map((item) => item.original_price),
        items.map((item) => item.unit_price),
        items.map((item) => item.quantity),
        items.map((item) => item.subtotal),
      ]
    );
    return id;
  },

  updateStatus: (tx: Queryable, id: number, status: OrderStatus) =>
    tx(`UPDATE orders SET status = $2, updated_at = now() WHERE id = $1`, [id, status]),
};
