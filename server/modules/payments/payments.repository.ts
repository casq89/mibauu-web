import 'server-only';
import { query, type Queryable } from '@/server/db/pool';
import type { PaymentStatus } from './payments.schemas';
import type { WompiEnvironment } from './wompi';

export type PaymentRow = {
  id: number;
  order_id: number;
  environment: WompiEnvironment;
  reference: string;
  amount_in_cents: number;
  currency: string;
  status: PaymentStatus;
  transaction_id: string | null;
  expires_at: Date;
};

export type NewPayment = {
  order_id: number;
  environment: WompiEnvironment;
  reference: string;
  amount_in_cents: number;
  expires_at: Date;
};

const PAYMENT_COLUMNS =
  'id, order_id, environment, reference, amount_in_cents, currency, status, transaction_id, expires_at';

export const paymentsRepository = {
  insert: async (tx: Queryable, payment: NewPayment) => {
    const [row] = await tx<PaymentRow>(
      `INSERT INTO payment (order_id, environment, reference, amount_in_cents, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${PAYMENT_COLUMNS}`,
      [payment.order_id, payment.environment, payment.reference, payment.amount_in_cents, payment.expires_at]
    );
    return row;
  },

  /** Order of a payment reference (no lock: lock the order first, then the payment). */
  findOrderIdByReference: async (reference: string) => {
    const rows = await query<{ order_id: number }>(
      `SELECT order_id FROM payment WHERE reference = $1`,
      [reference]
    );
    return rows[0]?.order_id ?? null;
  },

  /** Every attempt of an order, oldest first, locked until the transaction ends. */
  lockByOrder: (tx: Queryable, orderId: number) =>
    tx<PaymentRow>(
      `SELECT ${PAYMENT_COLUMNS}
         FROM payment
        WHERE order_id = $1
        ORDER BY id
          FOR UPDATE`,
      [orderId]
    ),

  /**
   * References of the attempts of one environment that may still have a transaction Wompi has
   * not told us about.
   */
  findOpenReferences: async (orderId: number, environment: WompiEnvironment) =>
    (
      await query<{ reference: string }>(
        `SELECT reference FROM payment
          WHERE order_id = $1 AND environment = $2 AND status IN ('CREATED', 'PENDING')
          ORDER BY id`,
        [orderId, environment]
      )
    ).map((row) => row.reference),

  update: (
    tx: Queryable,
    id: number,
    fields: {
      status: PaymentStatus;
      transaction_id?: string | null;
      payment_method_type?: string | null;
      status_message?: string | null;
    }
  ) =>
    tx(
      `UPDATE payment
          SET status = $2,
              transaction_id = COALESCE($3, transaction_id),
              payment_method_type = COALESCE($4, payment_method_type),
              status_message = COALESCE($5, status_message),
              updated_at = now()
        WHERE id = $1`,
      [
        id,
        fields.status,
        fields.transaction_id ?? null,
        fields.payment_method_type ?? null,
        fields.status_message ?? null,
      ]
    ),

  /** Marks the attempts that never got a transaction as abandoned. */
  expireCreated: (tx: Queryable, orderId: number) =>
    tx(
      `UPDATE payment SET status = 'EXPIRED', updated_at = now()
        WHERE order_id = $1 AND status = 'CREATED'`,
      [orderId]
    ),

  /** Unpaid orders whose last checkout link expired before `before`. */
  findExpiredUnpaidOrders: async (before: Date, limit: number) =>
    (
      await query<{ order_id: number }>(
        `SELECT p.order_id
           FROM payment p
           JOIN orders o ON o.id = p.order_id
          WHERE o.status = 'awaiting_payment'
          GROUP BY p.order_id
         HAVING MAX(p.expires_at) < $1
          ORDER BY p.order_id
          LIMIT $2`,
        [before, limit]
      )
    ).map((row) => row.order_id),
};
