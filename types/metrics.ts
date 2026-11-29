import { OrderStatus } from './orders';

export type MetricRange = '7d' | '30d' | '90d' | '12m';
export type MetricUnit = 'day' | 'week' | 'month';

export type SalesSummary = {
  /** Sum of the totals of the orders that were not cancelled. */
  revenue: number;
  /** Orders that were not cancelled. */
  orders: number;
  units: number;
  cancelled: number;
  average_ticket: number;
};

export type SalesBucket = {
  /** Local start of the day / week (Monday) / month, `YYYY-MM-DD`. */
  date: string;
  revenue: number;
  orders: number;
};

export type TopProduct = {
  /** null when the product was deleted. */
  product_id: number | null;
  name: string;
  units: number;
  revenue: number;
};

export type SalesMetrics = {
  range: MetricRange;
  unit: MetricUnit;
  first_day: string;
  last_day: string;
  current: SalesSummary;
  /** Same length, right before the current period. */
  previous: SalesSummary;
  series: SalesBucket[];
  top_products: TopProduct[];
  statuses: { status: OrderStatus; count: number }[];
};
