import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { STAFF } from './fixtures';
import {
  api,
  buildForm,
  expectUnauthorized,
  getToken,
  login,
  payOrder,
  pngFile,
  type PlacedOrder,
} from './helpers';

let token: string;

beforeAll(async () => {
  token = await getToken();
});

type Summary = {
  revenue: number;
  orders: number;
  units: number;
  cancelled: number;
  average_ticket: number;
};

type Metrics = {
  range: string;
  unit: string;
  first_day: string;
  last_day: string;
  current: Summary;
  previous: Summary;
  series: { date: string; revenue: number; orders: number }[];
  top_products: { product_id: number | null; name: string; units: number; revenue: number }[];
  statuses: { status: string; count: number }[];
};

const getMetrics = async (range?: string) => {
  const response = await api<{ data: Metrics }>(`/api/metrics${range ? `?range=${range}` : ''}`, {
    token,
  });
  expect(response.status).toBe(200);
  return response.body.data;
};

const createProduct = async (name: string, price: number) => {
  const response = await api('/api/products', {
    method: 'POST',
    token,
    form: buildForm(
      { name, description: '', price, stock: 50, promotion: false, disccount: 0, enable: true },
      pngFile()
    ),
  });
  expect(response.status).toBe(201);
  return response.body.data[0] as { id: number };
};

/** Places an order; paid by default (only paid orders are sales). */
const placeOrder = async (productId: number, quantity: number, { paid = true } = {}) => {
  const response = await api('/api/mobile/orders', {
    method: 'POST',
    json: {
      device_id: 'device-metrics-test',
      first_name: 'Ana',
      email: 'ana@example.com',
      phone: '3001234567',
      address: 'Calle 1',
      city: 'Medellín',
      items: [{ product_id: productId, quantity }],
    },
  });
  expect(response.status).toBe(201);
  const order = response.body.data[0] as PlacedOrder;
  if (paid) await payOrder(order);
  return order;
};

const statusCount = (metrics: Metrics, status: string) =>
  metrics.statuses.find((row) => row.status === status)?.count;

describe('GET /api/metrics', () => {
  it('requires a valid token', async () => {
    await expectUnauthorized('/api/metrics');
  });

  it('is available to staff users', async () => {
    const staffToken = await login(STAFF);
    const response = await api('/api/metrics', { token: staffToken });
    expect(response.status).toBe(200);
  });

  it('rejects an unknown range', async () => {
    const response = await api('/api/metrics?range=2y', { token });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/^range: /);
  });

  it('defaults to 30 days and returns one bucket per day, week or month', async () => {
    const defaults = await getMetrics();
    expect(defaults.range).toBe('30d');
    expect(defaults.unit).toBe('day');
    expect(defaults.series).toHaveLength(30);
    expect(defaults.statuses.map((row) => row.status)).toEqual([
      'awaiting_payment',
      'pending',
      'confirmed',
      'shipped',
      'delivered',
      'cancelled',
    ]);
    expect(defaults.first_day).toBe(defaults.series[0].date);

    expect((await getMetrics('7d')).series).toHaveLength(7);

    const weeks = await getMetrics('90d');
    expect(weeks.unit).toBe('week');
    expect(weeks.series).toHaveLength(13);
    // Weeks start on Monday.
    expect(new Date(`${weeks.series[0].date}T12:00:00Z`).getUTCDay()).toBe(1);

    const months = await getMetrics('12m');
    expect(months.unit).toBe('month');
    expect(months.series).toHaveLength(12);
    expect(months.series.every((bucket) => bucket.date.endsWith('-01'))).toBe(true);
  });

  it('counts paid sales of the period, ignores unpaid and cancelled orders and compares with the previous period', async () => {
    const product = await createProduct('Metrics best seller', 900000);
    const before = await getMetrics('7d');

    const sold = await placeOrder(product.id, 2); // 1.800.000 (high enough to be among the best sellers)
    const cancelled = await placeOrder(product.id, 1);
    expect(
      (await api(`/api/orders/${cancelled.id}`, { method: 'PUT', token, json: { status: 'cancelled' } }))
        .status
    ).toBe(200);
    // Not paid yet: not a sale, but it shows in the statuses.
    await placeOrder(product.id, 1, { paid: false });
    const old = await placeOrder(product.id, 3);
    // 8 days ago: outside the last 7 days, inside the 7 days before them.
    await dbQuery(`UPDATE orders SET created_at = now() - interval '8 days' WHERE id = $1`, [old.id]);

    const after = await getMetrics('7d');
    expect(after.current.revenue - before.current.revenue).toBe(sold.total);
    expect(after.current.orders - before.current.orders).toBe(1);
    expect(after.current.units - before.current.units).toBe(2);
    expect(after.current.cancelled - before.current.cancelled).toBe(1);
    expect(after.current.average_ticket).toBeCloseTo(after.current.revenue / after.current.orders, 2);
    expect(after.previous.revenue - before.previous.revenue).toBe(old.total);

    const today = after.series[after.series.length - 1];
    const todayBefore = before.series[before.series.length - 1];
    expect(today.revenue - todayBefore.revenue).toBe(sold.total);

    expect(statusCount(after, 'pending')! - statusCount(before, 'pending')!).toBe(1);
    expect(statusCount(after, 'awaiting_payment')! - statusCount(before, 'awaiting_payment')!).toBe(1);
    expect(statusCount(after, 'cancelled')! - statusCount(before, 'cancelled')!).toBe(1);

    const best = after.top_products.find((row) => row.product_id === product.id);
    expect(best).toEqual({
      product_id: product.id,
      name: 'Metrics best seller',
      units: 2,
      revenue: 1800000,
    });
    expect(after.top_products.length).toBeLessThanOrEqual(5);
  });
});
