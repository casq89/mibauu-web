import { beforeAll, describe, expect, it } from 'vitest';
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

type Fields = Record<string, string | number | boolean>;

const createProduct = async (overrides: Fields = {}) => {
  const fields = {
    name: 'Order test product',
    description: '',
    price: 10000,
    stock: 10,
    promotion: false,
    disccount: 0,
    enable: true,
    ...overrides,
  };
  const response = await api('/api/products', {
    method: 'POST',
    token,
    form: buildForm(fields, pngFile()),
  });
  expect(response.status).toBe(201);
  return response.body.data[0] as { id: number; name: string };
};

const stockOf = async (productId: number) =>
  (await api(`/api/products/${productId}`, { token })).body.data[0].stock as number;

const customer = {
  device_id: 'device-orders-test',
  first_name: '  Laura ',
  last_name: 'Gómez',
  email: 'Laura@Example.com',
  phone: '3001234567',
  address: 'Calle 1 # 2-3',
  city: 'Bogotá',
  notes: 'Tocar el timbre',
};

type Item = { product_id: number; quantity: number };

const placeOrder = (items: Item[], overrides: Record<string, unknown> = {}) =>
  api('/api/mobile/orders', { method: 'POST', json: { ...customer, ...overrides, items } });

const createOrder = async (items: Item[]) => {
  const response = await placeOrder(items);
  expect(response.status).toBe(201);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return response.body.data[0] as PlacedOrder & Record<string, any>;
};

/** An order the customer already paid (`pending`): staff can move it. */
const createPaidOrder = async (items: Item[]) => {
  const order = await createOrder(items);
  await payOrder(order);
  return order;
};

const setStatus = (id: number, status: string, authToken = token) =>
  api(`/api/orders/${id}`, { method: 'PUT', token: authToken, json: { status } });

describe('POST /api/mobile/orders', () => {
  it('creates an order awaiting payment, copies prices and subtracts stock', async () => {
    const food = await createProduct({ name: 'Food', price: 45000, stock: 10 });
    const snack = await createProduct({
      name: 'Snack',
      price: 12000,
      stock: 5,
      promotion: true,
      disccount: 10,
    });

    const order = await createOrder([
      { product_id: food.id, quantity: 2 },
      { product_id: snack.id, quantity: 3 },
    ]);

    expect(order).toMatchObject({
      id: expect.any(Number),
      device_id: 'device-orders-test',
      first_name: 'Laura',
      last_name: 'Gómez',
      email: 'laura@example.com',
      city: 'Bogotá',
      notes: 'Tocar el timbre',
      status: 'awaiting_payment',
      // 2 x 45000 + 3 x (12000 - 10%)
      total: 90000 + 32400,
    });
    expect(order.items).toEqual([
      {
        id: expect.any(Number),
        product_id: food.id,
        product_name: 'Food',
        original_price: 45000,
        unit_price: 45000,
        quantity: 2,
        subtotal: 90000,
      },
      {
        id: expect.any(Number),
        product_id: snack.id,
        product_name: 'Snack',
        original_price: 12000,
        unit_price: 10800,
        quantity: 3,
        subtotal: 32400,
      },
    ]);
    expect(await stockOf(food.id)).toBe(8);
    expect(await stockOf(snack.id)).toBe(2);
  });

  it('merges repeated products into one line', async () => {
    const product = await createProduct({ stock: 5 });
    const order = await createOrder([
      { product_id: product.id, quantity: 1 },
      { product_id: product.id, quantity: 2 },
    ]);
    expect(order.items).toHaveLength(1);
    expect(order.items[0].quantity).toBe(3);
    expect(await stockOf(product.id)).toBe(2);
  });

  it('rejects the whole order when one product is short on stock', async () => {
    const plenty = await createProduct({ name: 'Plenty', stock: 10 });
    const scarce = await createProduct({ name: 'Scarce', stock: 1 });

    const response = await placeOrder([
      { product_id: plenty.id, quantity: 3 },
      { product_id: scarce.id, quantity: 2 },
    ]);
    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'Not enough stock for "Scarce" (available: 1)' });
    // Nothing was subtracted.
    expect(await stockOf(plenty.id)).toBe(10);
    expect(await stockOf(scarce.id)).toBe(1);
  });

  it('rejects unknown or disabled products', async () => {
    const disabled = await createProduct({ enable: false });

    const unknown = await placeOrder([{ product_id: 999999, quantity: 1 }]);
    expect(unknown.status).toBe(400);
    expect(unknown.body).toEqual({ error: 'Product id: 999999 is not available' });

    const hidden = await placeOrder([{ product_id: disabled.id, quantity: 1 }]);
    expect(hidden.status).toBe(400);
    expect(await stockOf(disabled.id)).toBe(10);
  });

  it('validates the customer data and items', async () => {
    const product = await createProduct();
    const item = [{ product_id: product.id, quantity: 1 }];

    const noItems = await placeOrder([]);
    expect(noItems.status).toBe(400);
    expect(noItems.body.error).toMatch(/^items:/);

    const badQuantity = await placeOrder([{ product_id: product.id, quantity: 0 }]);
    expect(badQuantity.status).toBe(400);

    const badEmail = await placeOrder(item, { email: 'not-an-email' });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error).toMatch(/^email:/);

    const noAddress = await placeOrder(item, { address: '' });
    expect(noAddress.status).toBe(400);
    expect(noAddress.body.error).toMatch(/^address:/);

    const noDevice = await placeOrder(item, { device_id: undefined });
    expect(noDevice.status).toBe(400);

    expect(await stockOf(product.id)).toBe(10);
  });

  it('is public (no token needed)', async () => {
    const product = await createProduct();
    const response = await api('/api/mobile/orders', {
      method: 'POST',
      json: { ...customer, items: [{ product_id: product.id, quantity: 1 }] },
    });
    expect(response.status).toBe(201);
    expect(response.body.data[0].status).toBe('awaiting_payment');
  });
});

describe('/api/orders', () => {
  it('requires authentication on every method', async () => {
    await expectUnauthorized('/api/orders');
    await expectUnauthorized('/api/orders/1');
    await expectUnauthorized('/api/orders/1', 'PUT');
  });

  it('lists orders newest first, with their items', async () => {
    const product = await createProduct();
    const older = await createOrder([{ product_id: product.id, quantity: 1 }]);
    const newer = await createOrder([{ product_id: product.id, quantity: 1 }]);

    const { status, body } = await api('/api/orders', { token });
    expect(status).toBe(200);
    const ids = body.data.map((order: { id: number }) => order.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
    expect(body.data[0].items.length).toBeGreaterThan(0);
  });

  it('gets an order by id as an array', async () => {
    const product = await createProduct();
    const order = await createOrder([{ product_id: product.id, quantity: 1 }]);

    const found = await api(`/api/orders/${order.id}`, { token });
    expect(found.body.data).toHaveLength(1);
    expect(found.body.data[0]).toMatchObject({ id: order.id, total: order.total, items: order.items });
    expect(found.body.data[0].payments).toEqual([
      expect.objectContaining({ reference: order.payment.reference, status: 'CREATED' }),
    ]);
    // The token hash never leaves the server.
    expect(found.body.data[0]).not.toHaveProperty('access_token_hash');

    const missing = await api('/api/orders/999999', { token });
    expect(missing.body.data).toEqual([]);

    const invalid = await api('/api/orders/abc', { token });
    expect(invalid.status).toBe(400);
  });

  it('moves an order through its statuses without touching stock', async () => {
    const product = await createProduct({ stock: 5 });
    const order = await createPaidOrder([{ product_id: product.id, quantity: 2 }]);

    for (const status of ['confirmed', 'shipped', 'pending', 'delivered']) {
      const { status: code, body } = await setStatus(order.id, status);
      expect(code).toBe(200);
      expect(body.data[0].status).toBe(status);
    }
    expect(await stockOf(product.id)).toBe(3);

    // Delivered is final.
    const cancel = await setStatus(order.id, 'cancelled');
    expect(cancel.status).toBe(400);
    expect(cancel.body).toEqual({ error: 'The order is already delivered and cannot change' });
    expect(await stockOf(product.id)).toBe(3);
  });

  it('gives the stock back when cancelled, and cancelling is final', async () => {
    const product = await createProduct({ stock: 5 });
    const order = await createPaidOrder([{ product_id: product.id, quantity: 4 }]);
    expect(await stockOf(product.id)).toBe(1);

    const cancelled = await setStatus(order.id, 'cancelled');
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data[0].status).toBe('cancelled');
    expect(await stockOf(product.id)).toBe(5);

    // Same status again: no-op, the stock is not given back twice.
    expect((await setStatus(order.id, 'cancelled')).status).toBe(200);
    expect(await stockOf(product.id)).toBe(5);

    const reopen = await setStatus(order.id, 'pending');
    expect(reopen.status).toBe(400);
    expect(await stockOf(product.id)).toBe(5);
  });

  it('keeps the order when its product is deleted', async () => {
    const product = await createProduct({ name: 'Soon deleted', stock: 3 });
    const order = await createPaidOrder([{ product_id: product.id, quantity: 1 }]);

    await api(`/api/products/${product.id}`, { method: 'DELETE', token });

    const { body } = await api(`/api/orders/${order.id}`, { token });
    expect(body.data[0].items[0]).toMatchObject({ product_id: null, product_name: 'Soon deleted' });
    // Cancelling still works; there is no product to give the stock back to.
    expect((await setStatus(order.id, 'cancelled')).status).toBe(200);
  });

  it('validates the status and returns 404 for unknown orders', async () => {
    const product = await createProduct();
    const order = await createOrder([{ product_id: product.id, quantity: 1 }]);

    const invalid = await setStatus(order.id, 'lost');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toMatch(/^status:/);

    const missing = await setStatus(999999, 'confirmed');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'Order id: 999999 does not exist' });
  });

  it('is available to staff users too', async () => {
    const staffToken = await login(STAFF);
    expect((await api('/api/orders', { token: staffToken })).status).toBe(200);

    const product = await createProduct();
    const order = await createPaidOrder([{ product_id: product.id, quantity: 1 }]);
    expect((await setStatus(order.id, 'confirmed', staffToken)).status).toBe(200);
  });
});
