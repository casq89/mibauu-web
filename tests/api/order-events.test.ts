import { beforeAll, describe, expect, it } from 'vitest';
import { api, baseUrl, buildForm, getToken, payOrder, pngFile, type PlacedOrder } from './helpers';

let token: string;
let productId: number;

beforeAll(async () => {
  token = await getToken();
  const response = await api('/api/products', {
    method: 'POST',
    token,
    form: buildForm(
      {
        name: 'Order events product',
        description: '',
        price: 10000,
        stock: 500,
        promotion: false,
        disccount: 0,
        enable: true,
      },
      pngFile()
    ),
  });
  expect(response.status).toBe(201);
  productId = response.body.data[0].id;
});

const customer = {
  first_name: 'Laura',
  last_name: 'Gómez',
  email: 'laura@example.com',
  phone: '3001234567',
  address: 'Calle 1 # 2-3',
  city: 'Bogotá',
};

const placeOrder = async (deviceId: string) => {
  const response = await api('/api/mobile/orders', {
    method: 'POST',
    json: { ...customer, device_id: deviceId, items: [{ product_id: productId, quantity: 1 }] },
  });
  expect(response.status).toBe(201);
  return response.body.data[0] as PlacedOrder;
};

/** Placed and paid: staff can move it. */
const placePaidOrder = async (deviceId: string) => {
  const order = await placeOrder(deviceId);
  await payOrder(order);
  return order;
};

const setStatus = async (id: number, status: string) => {
  const response = await api(`/api/orders/${id}`, { method: 'PUT', token, json: { status } });
  expect(response.status).toBe(200);
};

type SseEvent = { event: string; data: { data: unknown } };

const EVENT_TIMEOUT_MS = 10_000;

/** Opens the SSE stream of a device; `next()` resolves with the next named event. */
const openStream = async (deviceId: string) => {
  const controller = new AbortController();
  const response = await fetch(
    `${baseUrl}/api/mobile/orders/events?device_id=${encodeURIComponent(deviceId)}`,
    { signal: controller.signal }
  );
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const readBlock = async (): Promise<string> => {
    for (;;) {
      const end = buffer.indexOf('\n\n');
      if (end !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        return block;
      }
      const { done, value } = await reader.read();
      if (done) throw new Error('The stream ended');
      buffer += decoder.decode(value, { stream: true });
    }
  };

  const next = async (): Promise<SseEvent> => {
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timed out waiting for an SSE event')), EVENT_TIMEOUT_MS)
    );
    const read = (async () => {
      for (;;) {
        const lines = (await readBlock()).split('\n');
        const event = lines.find((line) => line.startsWith('event: '))?.slice(7);
        const data = lines.find((line) => line.startsWith('data: '))?.slice(6);
        // `retry:` and `: ping` blocks have no event name.
        if (event && data) return { event, data: JSON.parse(data) };
      }
    })();
    return Promise.race([read, timeout]);
  };

  return { response, next, close: () => controller.abort() };
};

describe('GET /api/mobile/orders/events (public)', () => {
  it('requires a device_id', async () => {
    const { status, body } = await api('/api/mobile/orders/events');
    expect(status).toBe(400);
    expect(body).toEqual({ error: expect.stringContaining('device_id') });
  });

  it('answers as an event stream that proxies must not buffer or transform', async () => {
    const stream = await openStream('device-events-headers');
    try {
      expect(stream.response.status).toBe(200);
      expect(stream.response.headers.get('content-type')).toContain('text/event-stream');
      expect(stream.response.headers.get('cache-control')).toContain('no-transform');
    } finally {
      stream.close();
    }
  });

  it('starts with a snapshot of the status of every order of the device', async () => {
    const first = await placePaidOrder('device-events-snapshot');
    const second = await placeOrder('device-events-snapshot');
    await placeOrder('device-events-snapshot-other');
    await setStatus(first.id, 'confirmed');

    const stream = await openStream('device-events-snapshot');
    try {
      const snapshot = await stream.next();
      expect(snapshot.event).toBe('snapshot');
      // Newest first, only this device's orders, and no personal data.
      expect(snapshot.data.data).toEqual([
        { id: second.id, status: 'awaiting_payment', updated_at: expect.any(String) },
        { id: first.id, status: 'confirmed', updated_at: expect.any(String) },
      ]);
    } finally {
      stream.close();
    }
  });

  it('sends an empty snapshot to a device without orders', async () => {
    const stream = await openStream('device-events-empty');
    try {
      expect(await stream.next()).toEqual({ event: 'snapshot', data: { data: [] } });
    } finally {
      stream.close();
    }
  });

  it('pushes the new status when the dashboard changes an order', async () => {
    const order = await placePaidOrder('device-events-change');
    const stream = await openStream('device-events-change');
    try {
      expect((await stream.next()).event).toBe('snapshot');

      await setStatus(order.id, 'confirmed');
      expect(await stream.next()).toEqual({
        event: 'order',
        data: { data: { id: order.id, status: 'confirmed', updated_at: expect.any(String) } },
      });

      await setStatus(order.id, 'shipped');
      expect((await stream.next()).data.data).toMatchObject({ id: order.id, status: 'shipped' });
    } finally {
      stream.close();
    }
  });

  it('pushes an order placed while the stream is open', async () => {
    const stream = await openStream('device-events-create');
    try {
      expect((await stream.next()).event).toBe('snapshot');

      const order = await placeOrder('device-events-create');
      expect(await stream.next()).toEqual({
        event: 'order',
        data: { data: { id: order.id, status: 'awaiting_payment', updated_at: expect.any(String) } },
      });
    } finally {
      stream.close();
    }
  });

  it('pushes "pending" when the payment is approved', async () => {
    const order = await placeOrder('device-events-paid');
    const stream = await openStream('device-events-paid');
    try {
      expect((await stream.next()).data.data).toEqual([
        { id: order.id, status: 'awaiting_payment', updated_at: expect.any(String) },
      ]);

      await payOrder(order);
      expect((await stream.next()).data.data).toMatchObject({ id: order.id, status: 'pending' });
    } finally {
      stream.close();
    }
  });

  it('does not push anything when the status does not change', async () => {
    const order = await placePaidOrder('device-events-same');
    const stream = await openStream('device-events-same');
    try {
      expect((await stream.next()).event).toBe('snapshot');

      await setStatus(order.id, 'confirmed');
      await setStatus(order.id, 'confirmed');
      await setStatus(order.id, 'shipped');

      expect((await stream.next()).data.data).toMatchObject({ status: 'confirmed' });
      // The repeated `confirmed` was not sent: the next event is `shipped`.
      expect((await stream.next()).data.data).toMatchObject({ status: 'shipped' });
    } finally {
      stream.close();
    }
  });

  it('does not push the orders of other devices', async () => {
    const mine = await placePaidOrder('device-events-mine');
    const other = await placePaidOrder('device-events-not-mine');
    const stream = await openStream('device-events-mine');
    try {
      expect((await stream.next()).event).toBe('snapshot');

      await setStatus(other.id, 'confirmed');
      await setStatus(mine.id, 'confirmed');

      // The first event is mine: the other device's change never reached this stream.
      expect((await stream.next()).data.data).toMatchObject({ id: mine.id, status: 'confirmed' });
    } finally {
      stream.close();
    }
  });
});
