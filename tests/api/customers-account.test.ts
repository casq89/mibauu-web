import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { api, buildForm, firebaseToken, getToken, pngFile, withOrderToken } from './helpers';

// Deleting an account and merging a guest session into an account (Firebase customers).

let adminToken: string;
let productId: number;
let counter = 0;
const uniq = (prefix: string) => `${prefix}-${Date.now()}-${++counter}`;

beforeAll(async () => {
  adminToken = await getToken();
  const created = await api('/api/products', {
    method: 'POST',
    token: adminToken,
    form: buildForm(
      { name: 'Account test product', description: '', price: 10000, stock: 5000, promotion: false, disccount: 0, enable: true },
      pngFile()
    ),
  });
  productId = created.body.data[0].id;
});

const me = (token: string) => api('/api/mobile/me', { token });
const customerOf = async (token: string) => (await me(token)).body.data[0].id as number;
const count = async (sql: string, params: unknown[] = []) => Number((await dbQuery<{ n: string }>(sql, params))[0].n);

const addPet = (token: string | undefined, device_id: string) =>
  api('/api/mobile/pets', { method: 'POST', token, json: { device_id, name: 'Luna', species: 'cat' } });
const addConsent = (token: string, device_id: string) =>
  api('/api/mobile/consents', {
    method: 'POST',
    token,
    json: { device_id, consent_options: [{ id: 1, name: 'Datos', description: 'x', enable: true }] },
  });
const addFeedback = (token: string, device_id: string) =>
  api('/api/mobile/feedback', {
    method: 'POST',
    token,
    json: { device_id, survey_id: 'app_nps', survey_version: 1, nps_score: 9, comment: 'Muy buena' },
  });
const addContact = (token: string, device_id: string) =>
  api('/api/mobile/contact', {
    method: 'POST',
    token,
    json: { device_id, name: 'Ana', email: 'ana@correo.com', message: 'Hola, tengo una pregunta' },
  });
const placeOrder = (token: string | undefined, device_id: string) =>
  api('/api/mobile/orders', {
    method: 'POST',
    token,
    json: {
      device_id,
      first_name: 'Ana',
      last_name: 'Pérez',
      email: 'ana@correo.com',
      phone: '3001234567',
      address: 'Calle 1 # 2-3',
      city: 'Bogotá',
      notes: 'Timbre',
      items: [{ product_id: productId, quantity: 1 }],
    },
  });
/** A placed order that the customer cancelled: a final status, so it does not block deleting the account. */
const cancelledOrder = async (token: string, device_id: string) => {
  const placed = (await placeOrder(token, device_id)).body.data[0];
  const cancelled = await withOrderToken(`/api/mobile/orders/${placed.id}/cancel`, placed.access_token, 'POST');
  expect(cancelled.status).toBe(200);
  return placed.id as number;
};

describe('DELETE /api/mobile/me', () => {
  it('needs a token', async () => {
    expect((await api('/api/mobile/me', { method: 'DELETE' })).status).toBe(401);
  });

  it('deletes the customer and their personal data, and anonymizes their orders', async () => {
    const token = await firebaseToken({ uid: uniq('del'), email: 'ana@correo.com', name: 'Ana' });
    const device = uniq('dev');
    const id = await customerOf(token);
    await addPet(token, device);
    await addConsent(token, device);
    await addFeedback(token, device);
    await addContact(token, device);
    const orderId = await cancelledOrder(token, device);

    const { status, body } = await api('/api/mobile/me', { method: 'DELETE', token });

    expect(status).toBe(200);
    expect(body).toEqual({ data: [{ deleted: true }] });
    for (const table of ['pet', 'consent', 'feedback', 'contact_message']) {
      expect(await count(`SELECT count(*) AS n FROM ${table} WHERE device_id = $1`, [device]), table).toBe(0);
    }
    expect(await count(`SELECT count(*) AS n FROM customer WHERE id = $1`, [id])).toBe(0);

    // The sale stays for the books, with nothing that identifies the customer.
    const [order] = await dbQuery<Record<string, string | null>>(`SELECT * FROM orders WHERE id = $1`, [orderId]);
    expect(order).toMatchObject({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      notes: '',
      device_id: 'deleted',
      customer_id: null,
      status: 'cancelled',
    });
    expect(Number(order.total)).toBe(10000);
    expect(await count(`SELECT count(*) AS n FROM order_item WHERE order_id = $1`, [orderId])).toBe(1);
  });

  it('refuses while an order is in progress (awaiting payment) and deletes nothing', async () => {
    const token = await firebaseToken({ uid: uniq('busy'), email: 'busy@correo.com' });
    const device = uniq('dev');
    const id = await customerOf(token);
    await addPet(token, device);
    const placed = await placeOrder(token, device);
    expect(placed.status).toBe(201);

    const { status, body } = await api('/api/mobile/me', { method: 'DELETE', token });

    expect(status).toBe(409);
    expect(body).toEqual({ error: 'You have orders in progress' });
    expect(await count(`SELECT count(*) AS n FROM customer WHERE id = $1`, [id])).toBe(1);
    expect(await count(`SELECT count(*) AS n FROM pet WHERE device_id = $1`, [device])).toBe(1);
    const [order] = await dbQuery<{ first_name: string }>(`SELECT first_name FROM orders WHERE id = $1`, [placed.body.data[0].id]);
    expect(order.first_name).toBe('Ana');
  });

  it('leaves other customers and guests untouched', async () => {
    const mine = await firebaseToken({ uid: uniq('mine'), email: 'mine@correo.com' });
    const other = await firebaseToken({ uid: uniq('other'), email: 'other@correo.com' });
    const device = uniq('dev');
    const guestDevice = uniq('guest');
    await addPet(other, device);
    await addPet(undefined, guestDevice);
    await customerOf(mine);

    await api('/api/mobile/me', { method: 'DELETE', token: mine });

    expect(await count(`SELECT count(*) AS n FROM pet WHERE device_id = $1`, [device])).toBe(1);
    expect(await count(`SELECT count(*) AS n FROM pet WHERE device_id = $1`, [guestDevice])).toBe(1);
    expect((await me(other)).status).toBe(200);
  });

  it('a second call with the same token starts from a new, empty customer', async () => {
    const token = await firebaseToken({ uid: uniq('again') });
    const first = await customerOf(token);

    await api('/api/mobile/me', { method: 'DELETE', token });
    const second = await customerOf(token);

    expect(second).not.toBe(first);
  });
});

describe('POST /api/mobile/me/merge', () => {
  const merge = (token: string | undefined, previous_token?: string) =>
    api('/api/mobile/me/merge', { method: 'POST', token, json: previous_token === undefined ? {} : { previous_token } });

  it('needs a token', async () => {
    expect((await merge(undefined, 'x')).status).toBe(401);
  });

  it('needs the previous session token', async () => {
    const account = await firebaseToken({ uid: uniq('acc'), email: 'acc@correo.com' });

    const missing = await merge(account);
    const invalid = await merge(account, 'basura.no.valido');

    expect(missing.status).toBe(400);
    expect(missing.body.error).toContain('previous_token');
    expect(invalid.status).toBe(400);
    expect(invalid.body).toEqual({ error: 'Invalid previous token' });
  });

  it('moves what the guest session created into the account, and removes the guest customer', async () => {
    const guest = await firebaseToken({ uid: uniq('guest') });
    const account = await firebaseToken({ uid: uniq('acc'), email: 'acc@correo.com' });
    const device = uniq('dev');
    const guestId = await customerOf(guest);
    const accountId = await customerOf(account);
    await addPet(guest, device);
    await addConsent(guest, device);
    await addFeedback(guest, device);
    await addContact(guest, device);
    const order = (await placeOrder(guest, device)).body.data[0];

    const { status, body } = await merge(account, guest);

    expect(status).toBe(200);
    expect(body.data[0]).toEqual({
      moved: { orders: 1, pets: 1, consents: 1, feedback: 1, contact_messages: 1 },
    });
    for (const table of ['pet', 'consent', 'feedback', 'contact_message']) {
      const [row] = await dbQuery<{ customer_id: string }>(`SELECT customer_id FROM ${table} WHERE device_id = $1`, [device]);
      expect(Number(row.customer_id), table).toBe(accountId);
    }
    const [moved] = await dbQuery<{ customer_id: string }>(`SELECT customer_id FROM orders WHERE id = $1`, [order.id]);
    expect(Number(moved.customer_id)).toBe(accountId);
    expect(await count(`SELECT count(*) AS n FROM customer WHERE id = $1`, [guestId])).toBe(0);
  });

  it('is safe to repeat: the second time there is nothing left to move', async () => {
    const guest = await firebaseToken({ uid: uniq('guest') });
    const account = await firebaseToken({ uid: uniq('acc'), email: 'acc@correo.com' });
    await customerOf(account);
    await addPet(guest, uniq('dev'));

    await merge(account, guest);
    const again = await merge(account, guest);

    expect(again.status).toBe(200);
    expect(again.body.data[0].moved).toEqual({ orders: 0, pets: 0, consents: 0, feedback: 0, contact_messages: 0 });
  });

  it('a guest session that never made a request has nothing to move', async () => {
    const guest = await firebaseToken({ uid: uniq('silent') });
    const account = await firebaseToken({ uid: uniq('acc'), email: 'acc@correo.com' });

    const { status, body } = await merge(account, guest);

    expect(status).toBe(200);
    expect(body.data[0].moved.pets).toBe(0);
  });

  it('only a guest (anonymous) session can be merged: a real account cannot be taken over', async () => {
    const victim = await firebaseToken({ uid: uniq('victim'), email: 'victim@correo.com' });
    const attacker = await firebaseToken({ uid: uniq('attacker'), email: 'attacker@correo.com' });
    const victimId = await customerOf(victim);
    await addPet(victim, uniq('dev'));

    const { status, body } = await merge(attacker, victim);

    expect(status).toBe(400);
    expect(body).toEqual({ error: 'Only a guest session can be merged' });
    expect(await count(`SELECT count(*) AS n FROM customer WHERE id = $1`, [victimId])).toBe(1);
    expect(await count(`SELECT count(*) AS n FROM pet WHERE customer_id = $1`, [victimId])).toBe(1);
  });

  it('cannot merge a session into itself', async () => {
    const uid = uniq('same');
    const token = await firebaseToken({ uid });

    const { status, body } = await merge(token, await firebaseToken({ uid }));

    expect(status).toBe(400);
    expect(body).toEqual({ error: 'Only a guest session can be merged' });
  });

  it('refuses an expired previous token', async () => {
    const account = await firebaseToken({ uid: uniq('acc'), email: 'acc@correo.com' });
    const expired = await firebaseToken({ uid: uniq('guest'), expiresIn: -60 });

    expect((await merge(account, expired)).status).toBe(400);
  });
});
