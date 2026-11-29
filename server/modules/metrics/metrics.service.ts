import 'server-only';
import { ORDER_STATUSES } from '@/server/modules/orders/orders.schemas';
import { metricsRepository, type SalesSummaryRow } from './metrics.repository';
import { METRIC_RANGES, type MetricRange } from './metrics.schemas';

/** Days, weeks and months are counted in the store's local time (Colombia). */
export const STORE_TIME_ZONE = 'America/Bogota';

const TOP_PRODUCTS_LIMIT = 5;

const roundMoney = (value: number) => Math.round(value * 100) / 100;

const withAverage = (summary: SalesSummaryRow) => ({
  ...summary,
  average_ticket: summary.orders > 0 ? roundMoney(summary.revenue / summary.orders) : 0,
});

export const metricsService = {
  /**
   * Sales metrics of the range: totals (plus the previous period of the same length, to
   * compare), sales per bucket, best sellers and orders per status. Cancelled orders are
   * not sales: they only count in `cancelled` and in `statuses`.
   */
  sales: async (range: MetricRange) => {
    const { unit, count } = METRIC_RANGES[range];
    const period = await metricsRepository.periodBounds(STORE_TIME_ZONE, unit, count);

    const [current, previous, series, topProducts, statusRows] = await Promise.all([
      metricsRepository.summary(period.from, period.to),
      metricsRepository.summary(period.previous_from, period.from),
      metricsRepository.salesByBucket(STORE_TIME_ZONE, unit, period.from, period.to),
      metricsRepository.topProducts(period.from, period.to, TOP_PRODUCTS_LIMIT),
      metricsRepository.ordersByStatus(period.from, period.to),
    ]);

    const countByStatus = new Map(statusRows.map((row) => [row.status, row.count]));

    return {
      range,
      unit,
      first_day: period.first_day,
      last_day: period.last_day,
      current: withAverage(current),
      previous: withAverage(previous),
      series,
      top_products: topProducts,
      statuses: ORDER_STATUSES.map((status) => ({ status, count: countByStatus.get(status) ?? 0 })),
    };
  },
};
