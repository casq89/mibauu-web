import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { FAKE_WOMPI, TEST_RETURN_URL } from './fixtures';
import {
  api,
  baseUrl,
  buildForm,
  getToken,
  payOrder,
  pngFile,
  registerTransaction,
  sendWompiEvent,
  transactionFor,
  withOrderToken,
  type PlacedOrder,
} from './helpers';

let token: string;

beforeAll(async () => {
  token = await getToken();
});

const createProduct = async (stock = 10) => {
  const response = await api('/api/products', {
    method: 'POST',
    token,
    form: buildForm(
      { name: 'Payment test product', description: '', price: 25000, stock, promotion: false, disccount: 0, enable: true },
      pngFile()
    ),
  });
  expect(response.status).toBe(201);
  return response.body.data[0] as { id: number };
};

const stockOf = async (productId: number) =>
  (await api(`/api/products/${productId}`, { token })).body.data[0].stock as number;

const placeOrder = async (productId: number, quantity = 1) => {
  const response = await api('/api/mobile/orders', {
    method: 'POST',
    json: {
      device_id: 'device-payments-test',
      first_name: 'Laura',
      last_name: 'Gómez',
      email: 'laura@example.com',
      phone: '3001234567',
      address: 'Calle 1 # 2-3',
      city: 'Bogotá',
      items: [{ product_id: productId, quantity }],
    },
  });
  expect(response.status).toBe(201);
  return response.body.data[0] as PlacedOrder;
};

const getOrder = (order: PlacedOrder, orderToken = order.access_token) =>
  withOrderToken(`/api/mobile/orders/${order.id}`, orderToken);

const dashboardOrder = async (id: number) => (await api(`/api/orders/${id}`, { token })).body.data[0];

/** Waits until `check` passes (the sweeper runs every second in the tests). */
const eventually = async (check: () => Promise<void>, timeoutMs = 15_000) => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await check();
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
};

describe('POST /api/mobile/orders (payment)', () => {
  it('answers with the access token and a signed Wompi checkout link', async () => {
    const product = await createProduct();
    const before = Date.now();
    const order = await placeOrder(product.id, 2);

    expect(order.status).toBe('awaiting_payment');
    expect(order.total).toBe(50000);
    expect(order.access_token).toMatch(/^[\w-]{40,}$/);
    expect(order.payment).toMatchObject({ status: 'CREATED', reference: expect.stringMatching(/^MB-\d+-/) });
    expect(order).not.toHaveProperty('payments');

    const expiresAt = new Date(order.payment.expires_at).getTime();
    expect(expiresAt - before).toBeGreaterThan(29 * 60_000);
    expect(expiresAt - before).toBeLessThan(31 * 60_000);

    const url = new URL(order.payment.checkout_url!);
    expect(`${url.origin}${url.pathname}`).toBe('https://checkout.wompi.co/p/');
    const params = url.searchParams;
    expect(params.get('public-key')).toBe(FAKE_WOMPI.publicKey);
    expect(params.get('currency')).toBe('COP');
    expect(params.get('amount-in-cents')).toBe('5000000');
    expect(params.get('reference')).toBe(order.payment.reference);
    expect(params.get('customer-data:email')).toBe('laura@example.com');
    expect(params.get('customer-data:full-name')).toBe('Laura Gómez');
    // The test server's APP_URL is localhost, which Wompi rejects (403), and it does not take
    // the app's deep link either: no redirect, Wompi shows its own result page.
    expect(params.has('redirect-url')).toBe(false);
    const expiration = params.get('expiration-time')!;
    expect(new Date(expiration).getTime()).toBe(expiresAt);
    expect(params.get('signature:integrity')).toBe(
      createHash('sha256')
        .update(`${order.payment.reference}5000000COP${expiration}${FAKE_WOMPI.integritySecret}`)
        .digest('hex')
    );
  });
});

describe('POST /api/webhooks/wompi', () => {
  it('marks the order as paid when the payment is approved (once)', async () => {
    const order = await placeOrder((await createProduct()).id);
    const approved = transactionFor(order, 'APPROVED', { payment_method_type: 'NEQUI' });

    expect((await sendWompiEvent(approved)).status).toBe(200);
    expect((await sendWompiEvent(approved)).status).toBe(200); // Wompi retries: no-op

    const stored = await dashboardOrder(order.id);
    expect(stored.status).toBe('pending');
    expect(stored.payments).toEqual([
      expect.objectContaining({
        reference: order.payment.reference,
        status: 'APPROVED',
        transaction_id: approved.id,
        payment_method_type: 'NEQUI',
      }),
    ]);

    const seen = await getOrder(order);
    expect(seen.body.data[0]).toMatchObject({ status: 'pending', payment: { status: 'APPROVED', checkout_url: null } });
  });

  it('rejects events with a wrong signature and changes nothing', async () => {
    const order = await placeOrder((await createProduct()).id);

    const forged = await sendWompiEvent(transactionFor(order, 'APPROVED'), { secret: 'not-the-secret' });
    expect(forged.status).toBe(400);
    expect(forged.body).toEqual({ error: 'Invalid signature' });

    // Signed, then the amount changed on the way.
    const tampered = await sendWompiEvent(transactionFor(order, 'APPROVED'), {
      tamper: (event) => {
        const data = event.data as { transaction: { amount_in_cents: number } };
        data.transaction.amount_in_cents = 100;
      },
    });
    expect(tampered.status).toBe(400);

    const malformed = await api('/api/webhooks/wompi', { method: 'POST', json: { event: 'x' } });
    expect(malformed.status).toBe(400);

    expect((await dashboardOrder(order.id)).status).toBe('awaiting_payment');
  });

  it('records the Wompi environment of each attempt (the test server runs WOMPI_ENV=test)', async () => {
    const order = await placeOrder((await createProduct()).id);
    expect((await dashboardOrder(order.id)).payments).toEqual([
      expect.objectContaining({ reference: order.payment.reference, environment: 'test' }),
    ]);
  });

  it('ignores events of the other Wompi environment, whatever they say', async () => {
    const order = await placeOrder((await createProduct()).id);
    const fromProd = await sendWompiEvent(transactionFor(order, 'APPROVED'), {
      tamper: (event) => {
        event.environment = 'prod';
      },
    });
    expect(fromProd.status).toBe(200);
    expect((await dashboardOrder(order.id)).status).toBe('awaiting_payment');
  });

  it('ignores a genuine transaction whose amount does not match the order', async () => {
    const order = await placeOrder((await createProduct()).id);
    const response = await sendWompiEvent(transactionFor(order, 'APPROVED', { amount_in_cents: 100 }));
    expect(response.status).toBe(200);
    expect((await dashboardOrder(order.id)).status).toBe('awaiting_payment');
  });

  it('ignores references it does not know and other events', async () => {
    const unknown = transactionFor(
      { total: 1000, payment: { reference: 'NOT-MIBAUU', status: 'CREATED', checkout_url: null, expires_at: '' } },
      'APPROVED'
    );
    expect((await sendWompiEvent(unknown)).status).toBe(200);

    const order = await placeOrder((await createProduct()).id);
    const other = await sendWompiEvent(transactionFor(order, 'APPROVED'), {
      tamper: (event) => {
        event.event = 'nequi_token.updated';
      },
    });
    expect(other.status).toBe(200);
    expect((await dashboardOrder(order.id)).status).toBe('awaiting_payment');
  });

  it('keeps a declined order open so the customer can retry with a new link', async () => {
    const product = await createProduct(5);
    const order = await placeOrder(product.id);
    await sendWompiEvent(transactionFor(order, 'DECLINED'));

    const declined = await getOrder(order);
    expect(declined.body.data[0]).toMatchObject({
      status: 'awaiting_payment',
      payment: { status: 'DECLINED', checkout_url: null },
    });
    expect(await stockOf(product.id)).toBe(4); // still reserved

    const retry = await withOrderToken(`/api/mobile/orders/${order.id}/payments`, order.access_token, 'POST');
    expect(retry.status).toBe(201);
    const second = retry.body.data[0] as PlacedOrder;
    expect(second.payment.status).toBe('CREATED');
    expect(second.payment.reference).not.toBe(order.payment.reference);
    expect(second.payment.checkout_url).toContain(encodeURIComponent(second.payment.reference));

    // While a payment is in progress there is no new link.
    await sendWompiEvent(transactionFor(second, 'PENDING'));
    const busy = await withOrderToken(`/api/mobile/orders/${order.id}/payments`, order.access_token, 'POST');
    expect(busy.status).toBe(409);
    expect(busy.body).toEqual({ error: 'A payment is in progress' });

    await sendWompiEvent(transactionFor(second, 'APPROVED'));
    expect((await dashboardOrder(order.id)).status).toBe('pending');

    const paid = await withOrderToken(`/api/mobile/orders/${order.id}/payments`, order.access_token, 'POST');
    expect(paid.status).toBe(409);
    expect(paid.body).toEqual({ error: 'The order is not awaiting payment' });
  });

  it('records a payment approved after the order was cancelled (to refund it)', async () => {
    const order = await placeOrder((await createProduct()).id);
    const cancel = await withOrderToken(`/api/mobile/orders/${order.id}/cancel`, order.access_token, 'POST');
    expect(cancel.status).toBe(200);

    await sendWompiEvent(transactionFor(order, 'APPROVED'));

    const stored = await dashboardOrder(order.id);
    expect(stored.status).toBe('cancelled');
    expect(stored.payments[0].status).toBe('APPROVED');
  });
});

describe('GET /api/mobile/orders/:id', () => {
  it('needs the order token and hides other orders as 404', async () => {
    const product = await createProduct();
    const order = await placeOrder(product.id);
    const other = await placeOrder(product.id);

    const missing = await fetch(`${baseUrl}/api/mobile/orders/${order.id}`);
    expect(missing.status).toBe(404);
    expect((await getOrder(order, 'wrong-token')).status).toBe(404);
    expect((await getOrder(order, other.access_token)).status).toBe(404);
    expect((await withOrderToken('/api/mobile/orders/999999', order.access_token)).body).toEqual({
      error: 'Order not found',
    });

    const mine = await getOrder(order);
    expect(mine.status).toBe(200);
    expect(mine.body.data[0]).toMatchObject({
      id: order.id,
      status: 'awaiting_payment',
      payment: { reference: order.payment.reference, status: 'CREATED' },
    });
    expect(mine.body.data[0].payment.checkout_url).toContain('checkout.wompi.co');
  });

  it('asks Wompi when the webhook did not arrive', async () => {
    const order = await placeOrder((await createProduct()).id);
    await registerTransaction(transactionFor(order, 'APPROVED'));

    const seen = await getOrder(order);
    expect(seen.body.data[0]).toMatchObject({ status: 'pending', payment: { status: 'APPROVED' } });
  });
});

describe('GET /api/mobile/payments/return', () => {
  it('checks the transaction with Wompi and redirects to the app', async () => {
    const order = await placeOrder((await createProduct()).id);
    const transaction = transactionFor(order, 'APPROVED');
    await registerTransaction(transaction);

    const response = await fetch(
      `${baseUrl}/api/mobile/payments/return?order_id=${order.id}&id=${transaction.id}&env=test`,
      { redirect: 'manual' }
    );
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(`${TEST_RETURN_URL}?order_id=${order.id}`);
    expect((await dashboardOrder(order.id)).status).toBe('pending');
  });

  it('does not apply a transaction of another order', async () => {
    const product = await createProduct();
    const order = await placeOrder(product.id);
    const other = await placeOrder(product.id);
    const transaction = transactionFor(other, 'APPROVED');
    await registerTransaction(transaction);

    const response = await fetch(
      `${baseUrl}/api/mobile/payments/return?order_id=${order.id}&id=${transaction.id}`,
      { redirect: 'manual' }
    );
    expect(response.status).toBe(302);
    expect((await dashboardOrder(order.id)).status).toBe('awaiting_payment');
  });

  it('redirects even without a transaction id, and validates the order id', async () => {
    const order = await placeOrder((await createProduct()).id);
    const back = await fetch(`${baseUrl}/api/mobile/payments/return?order_id=${order.id}`, { redirect: 'manual' });
    expect(back.status).toBe(302);

    const invalid = await api('/api/mobile/payments/return?order_id=abc');
    expect(invalid.status).toBe(400);
  });
});

describe('POST /api/mobile/orders/:id/cancel', () => {
  it('cancels an unpaid order and gives the stock back', async () => {
    const product = await createProduct(5);
    const order = await placeOrder(product.id, 3);
    expect(await stockOf(product.id)).toBe(2);

    const cancelled = await withOrderToken(`/api/mobile/orders/${order.id}/cancel`, order.access_token, 'POST');
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data[0]).toMatchObject({ status: 'cancelled', payment: { status: 'EXPIRED' } });
    expect(await stockOf(product.id)).toBe(5);

    // Again: nothing to do, the stock is not given back twice.
    expect((await withOrderToken(`/api/mobile/orders/${order.id}/cancel`, order.access_token, 'POST')).status).toBe(200);
    expect(await stockOf(product.id)).toBe(5);
  });

  it('refuses when the order is paid or a payment is in progress', async () => {
    const product = await createProduct();
    const paid = await placeOrder(product.id);
    await payOrder(paid);
    const paidCancel = await withOrderToken(`/api/mobile/orders/${paid.id}/cancel`, paid.access_token, 'POST');
    expect(paidCancel.status).toBe(409);
    expect(paidCancel.body).toEqual({ error: 'The order is already paid' });

    // Wompi knows a pending transaction the webhook has not reported yet.
    const busy = await placeOrder(product.id);
    await registerTransaction(transactionFor(busy, 'PENDING', { payment_method_type: 'PSE' }));
    const busyCancel = await withOrderToken(`/api/mobile/orders/${busy.id}/cancel`, busy.access_token, 'POST');
    expect(busyCancel.status).toBe(409);
    expect(busyCancel.body).toEqual({ error: 'A payment is in progress' });

    const stranger = await withOrderToken(`/api/mobile/orders/${busy.id}/cancel`, 'wrong', 'POST');
    expect(stranger.status).toBe(404);
  });
});

describe('payment expiry', () => {
  const expire = (orderId: number) =>
    dbQuery(`UPDATE payment SET expires_at = now() - interval '10 minutes' WHERE order_id = $1`, [orderId]);

  it('cancels an unpaid order when its link expires and gives the stock back', async () => {
    const product = await createProduct(4);
    const order = await placeOrder(product.id, 4);
    expect(await stockOf(product.id)).toBe(0);

    await expire(order.id);

    await eventually(async () => {
      expect((await dashboardOrder(order.id)).status).toBe('cancelled');
    });
    expect((await dashboardOrder(order.id)).payments[0].status).toBe('EXPIRED');
    expect(await stockOf(product.id)).toBe(4);
  });

  it('does not cancel while Wompi has the payment in progress, and settles it when approved', async () => {
    const order = await placeOrder((await createProduct()).id);
    const pending = transactionFor(order, 'PENDING', { payment_method_type: 'PSE' });
    await registerTransaction(pending);
    await expire(order.id);

    await eventually(async () => {
      expect((await dashboardOrder(order.id)).payments[0].status).toBe('PENDING');
    });
    await new Promise((resolve) => setTimeout(resolve, 2500)); // a couple more sweeps
    expect((await dashboardOrder(order.id)).status).toBe('awaiting_payment');

    await registerTransaction({ ...pending, status: 'APPROVED' });
    await eventually(async () => {
      expect((await dashboardOrder(order.id)).status).toBe('pending');
    });
  });
});
