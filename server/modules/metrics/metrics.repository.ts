import 'server-only';
import { query } from '@/server/db/pool';
import type { OrderStatus } from '@/server/modules/orders/orders.schemas';
import type { MetricUnit } from './metrics.schemas';

export type PeriodBounds = {
  /** Start of the period (inclusive). */
  from: Date;
  /** End of the period (exclusive): the end of the current bucket. */
  to: Date;
  /** Start of the previous period of the same length (it ends at `from`). */
  previous_from: Date;
  /** First and last local day of the period, `YYYY-MM-DD`. */
  first_day: string;
  last_day: string;
};

export type SalesSummaryRow = {
  /** Sum of the totals of the paid orders that were not cancelled. */
  revenue: number;
  /** Orders that were not cancelled. */
  orders: number;
  /** Units in the orders that were not cancelled. */
  units: number;
  cancelled: number;
};

export type SalesBucketRow = {
  /** Local start of the bucket, `YYYY-MM-DD`. */
  date: string;
  revenue: number;
  orders: number;
};

export type TopProductRow = {
  /** null when the product was deleted. */
  product_id: number | null;
  /** Name used in the most recent purchase. */
  name: string;
  units: number;
  revenue: number;
};

export type StatusCountRow = { status: OrderStatus; count: number };

// Every query compares `created_at` with absolute timestamps; the time zone is only used
// where local buckets are built (`AT TIME ZONE`), never taken from the session settings.
export const metricsRepository = {
  /** Period made of `count` buckets of `unit` that ends with the current one. */
  periodBounds: async (timeZone: string, unit: MetricUnit, count: number) => {
    const [row] = await query<PeriodBounds>(
      `SELECT (cur - ($3::int - 1) * step) AT TIME ZONE $1          AS "from",
              (cur + step) AT TIME ZONE $1                           AS "to",
              (cur - (2 * $3::int - 1) * step) AT TIME ZONE $1       AS previous_from,
              to_char(cur - ($3::int - 1) * step, 'YYYY-MM-DD')      AS first_day,
              to_char(cur + step - interval '1 day', 'YYYY-MM-DD')   AS last_day
         FROM (SELECT date_trunc($2, now() AT TIME ZONE $1) AS cur,
                      ('1 ' || $2)::interval                AS step) s`,
      [timeZone, unit, count]
    );
    return row;
  },

  summary: async (from: Date, to: Date) => {
    const [row] = await query<SalesSummaryRow>(
      `SELECT COALESCE(SUM(o.total) FILTER (WHERE o.status NOT IN ('cancelled', 'awaiting_payment')), 0) AS revenue,
              COUNT(*) FILTER (WHERE o.status NOT IN ('cancelled', 'awaiting_payment'))                 AS orders,
              COALESCE(SUM(i.units) FILTER (WHERE o.status NOT IN ('cancelled', 'awaiting_payment')), 0) AS units,
              COUNT(*) FILTER (WHERE o.status = 'cancelled')                  AS cancelled
         FROM orders o
         LEFT JOIN (SELECT order_id, SUM(quantity) AS units FROM order_item GROUP BY order_id) i
                ON i.order_id = o.id
        WHERE o.created_at >= $1 AND o.created_at < $2`,
      [from, to]
    );
    return row;
  },

  /** One row per bucket of the period, empty buckets included (with zeros). */
  salesByBucket: (timeZone: string, unit: MetricUnit, from: Date, to: Date) =>
    query<SalesBucketRow>(
      `WITH buckets AS (
         SELECT generate_series(
                  ($3::timestamptz AT TIME ZONE $1),
                  ($4::timestamptz AT TIME ZONE $1) - ('1 ' || $2)::interval,
                  ('1 ' || $2)::interval
                ) AS bucket
       ), sales AS (
         SELECT date_trunc($2, created_at AT TIME ZONE $1) AS bucket,
                SUM(total) AS revenue,
                COUNT(*)   AS orders
           FROM orders
          WHERE status NOT IN ('cancelled', 'awaiting_payment') AND created_at >= $3 AND created_at < $4
          GROUP BY 1
       )
       SELECT to_char(b.bucket, 'YYYY-MM-DD') AS date,
              COALESCE(s.revenue, 0)          AS revenue,
              COALESCE(s.orders, 0)           AS orders
         FROM buckets b
         LEFT JOIN sales s ON s.bucket = b.bucket
        ORDER BY b.bucket`,
      [timeZone, unit, from, to]
    ),

  /** Best sellers by revenue; items of deleted products are grouped by name. */
  topProducts: (from: Date, to: Date, limit: number) =>
    query<TopProductRow>(
      `SELECT MAX(i.product_id) AS product_id,
              (array_agg(i.product_name ORDER BY o.created_at DESC, i.id DESC))[1] AS name,
              SUM(i.quantity) AS units,
              SUM(i.subtotal) AS revenue
         FROM order_item i
         JOIN orders o ON o.id = i.order_id
        WHERE o.status NOT IN ('cancelled', 'awaiting_payment') AND o.created_at >= $1 AND o.created_at < $2
        GROUP BY COALESCE(i.product_id::text, 'name:' || i.product_name)
        ORDER BY revenue DESC, units DESC, name
        LIMIT $3`,
      [from, to, limit]
    ),

  /** Orders created in the period per status (statuses without orders are missing). */
  ordersByStatus: (from: Date, to: Date) =>
    query<StatusCountRow>(
      `SELECT status, COUNT(*) AS count
         FROM orders
        WHERE created_at >= $1 AND created_at < $2
        GROUP BY status`,
      [from, to]
    ),
};
