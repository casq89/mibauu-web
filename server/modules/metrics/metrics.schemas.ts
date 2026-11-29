import { z } from 'zod';

/**
 * Time ranges of the metrics screen. Each one is a number of calendar buckets ending
 * with the current one (today / this week / this month), in the store's time zone.
 */
export const METRIC_RANGES = {
  '7d': { unit: 'day', count: 7 },
  '30d': { unit: 'day', count: 30 },
  '90d': { unit: 'week', count: 13 },
  '12m': { unit: 'month', count: 12 },
} as const;

export type MetricRange = keyof typeof METRIC_RANGES;
export type MetricUnit = (typeof METRIC_RANGES)[MetricRange]['unit'];

/** Query string of GET /api/metrics. */
export const metricsQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', '12m']).default('30d'),
});
