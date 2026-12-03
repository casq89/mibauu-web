import { generateKeyPair } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { api, buildForm, firebaseToken, getToken, pngFile, type ApiResponse } from './helpers';

// Customers sign in with Firebase (anonymous at first). The server verifies the ID token with
// Google's public keys (a fake here) and keeps a `customer` row per Firebase uid.

let adminToken: string;
let counter = 0;
const uniq = (prefix: string) => `${prefix}-${Date.now()}-${++counter}`;

beforeAll(async () => {
  adminToken = await getToken();
});

const me = (token?: string) => api('/api/mobile/me', { token });

describe('Firebase token verification (GET /api/mobile/me)', () => {
  it('needs a token', async () => {
    const { status, body } = await me();
    expect(status).toBe(401);
    expect(body).toEqual({ error: 'Missing access token' });
  });

  it('rejects tokens that are not valid Firebase tokens of this project', async () => {
    const { privateKey: strangerKey } = await generateKeyPair('RS256');
    const bad: Record<string, string> = {
      'not a token': 'garbage',
      expired: await firebaseToken({ uid: uniq('u'), expiresIn: -60 }),
      'another Firebase project': await firebaseToken({ uid: uniq('u'), projectId: 'someone-else' }),
      'signed with an unknown key': await firebaseToken({ uid: uniq('u'), signWith: strangerKey }),
      // The dashboard's own HS256 token must not work here either.
      'dashboard token': adminToken,
    };

    for (const [name, token] of Object.entries(bad)) {
      const { status, body } = await me(token);
      expect(status, name).toBe(401);
      expect(body, name).toEqual({ error: 'Invalid or expired access token' });
    }
  });

  it('a Firebase token is not a dashboard session', async () => {
    const token = await firebaseToken({ uid: uniq('u') });

    expect((await api('/api/orders', { token })).status).toBe(401);
    expect((await api('/api/users', { token })).status).toBe(401);
  });

  it('creates the customer from an anonymous session, once', async () => {
    const uid = uniq('anon');
    const token = await firebaseToken({ uid });

    const first = await me(token);
    const second = await me(token);

    expect(first.status).toBe(200);
    expect(first.body.data).toEqual([
      expect.objectContaining({
        id: expect.any(Number),
        email: null,
        display_name: '',
        is_anonymous: true,
        created_at: expect.any(String),
      }),
    ]);
    expect(second.body.data[0].id).toBe(first.body.data[0].id);
    const rows = await dbQuery(`SELECT 1 FROM customer WHERE firebase_uid = $1`, [uid]);
    expect(rows).toHaveLength(1);
  });

  it('does not reveal anything that is not the customer\'s own data', async () => {
    const { body } = await me(await firebaseToken({ uid: uniq('anon') }));

    expect(Object.keys(body.data[0]).sort()).toEqual(
      ['created_at', 'display_name', 'email', 'id', 'is_anonymous'].sort()
    );
  });

  it('keeps the same customer when the anonymous session becomes an account', async () => {
    const uid = uniq('upgrade');
    const anonymous = await me(await firebaseToken({ uid }));

    const account = await me(await firebaseToken({ uid, email: 'Ana@Correo.com', name: 'Ana Pérez' }));

    expect(account.body.data[0]).toEqual(
      expect.objectContaining({
        id: anonymous.body.data[0].id,
        email: 'ana@correo.com',
        is_anonymous: false,
        // The name comes from the token only when the customer is created.
        display_name: '',
      })
    );
  });

  it('takes the name from the token when it creates an account customer', async () => {
    const { body } = await me(await firebaseToken({ uid: uniq('g'), email: 'g@correo.com', name: 'Gabriela', provider: 'google.com' }));

    expect(body.data[0].display_name).toBe('Gabriela');
  });

  it('two requests at once for a new customer create a single row', async () => {
    const uid = uniq('race');
    const token = await firebaseToken({ uid });

    const results = await Promise.all([me(token), me(token), me(token)]);

    expect(new Set(results.map((result) => result.body.data[0].id)).size).toBe(1);
    expect(await dbQuery(`SELECT 1 FROM customer WHERE firebase_uid = $1`, [uid])).toHaveLength(1);
  });
});

describe('PUT /api/mobile/me', () => {
  it('needs a token', async () => {
    expect((await api('/api/mobile/me', { method: 'PUT', json: { display_name: 'Ana' } })).status).toBe(401);
  });

  it('changes the name (trimmed) and keeps it over the one in the token', async () => {
    const uid = uniq('name');
    const token = await firebaseToken({ uid, email: 'n@correo.com', name: 'Name In Token' });

    const put = await api('/api/mobile/me', { method: 'PUT', token, json: { display_name: '  Ana Pérez ' } });
    const after = await me(token);

    expect(put.status).toBe(200);
    expect(put.body.data[0].display_name).toBe('Ana Pérez');
    expect(after.body.data[0].display_name).toBe('Ana Pérez');
  });

  it.each([
    ['empty', ''],
    ['blank', '   '],
    ['over 100 characters', 'x'.repeat(101)],
  ])('rejects a name that is %s', async (_name, display_name) => {
    const token = await firebaseToken({ uid: uniq('bad') });

    const { status, body } = await api('/api/mobile/me', { method: 'PUT', token, json: { display_name } });

    expect(status).toBe(400);
    expect(body.error).toContain('display_name');
  });
});

describe('data of a signed-in customer is linked to them', () => {
  let productId: number;

  beforeAll(async () => {
    const created = await api('/api/products', {
      method: 'POST',
      token: adminToken,
      form: buildForm(
        { name: 'Customer test product', description: '', price: 10000, stock: 500, promotion: false, disccount: 0, enable: true },
        pngFile()
      ),
    });
    productId = created.body.data[0].id;
  });

  type Scenario = {
    name: string;
    table: string;
    create: (token: string | undefined, deviceId: string) => Promise<ApiResponse<{ data: { id: number }[] }>>;
  };

  const scenarios: Scenario[] = [
    {
      name: 'a pet',
      table: 'pet',
      create: (token, device_id) =>
        api('/api/mobile/pets', { method: 'POST', token, json: { device_id, name: 'Luna', species: 'cat' } }),
    },
    {
      name: 'the consents',
      table: 'consent',
      create: (token, device_id) =>
        api('/api/mobile/consents', {
          method: 'POST',
          token,
          json: { device_id, consent_options: [{ id: 1, name: 'Datos', description: 'x', enable: true }] },
        }),
    },
    {
      name: 'a feedback answer',
      table: 'feedback',
      create: (token, device_id) =>
        api('/api/mobile/feedback', {
          method: 'POST',
          token,
          json: { device_id, survey_id: 'app_nps', survey_version: 1, nps_score: 9 },
        }),
    },
    {
      name: 'a contact message',
      table: 'contact_message',
      create: (token, device_id) =>
        api('/api/mobile/contact', {
          method: 'POST',
          token,
          json: { device_id, name: 'Ana', email: 'ana@correo.com', message: 'Hola, tengo una pregunta' },
        }),
    },
    {
      name: 'an order',
      table: 'orders',
      create: (token, device_id) =>
        api('/api/mobile/orders', {
          method: 'POST',
          token,
          json: {
            device_id,
            first_name: 'Ana',
            email: 'ana@correo.com',
            phone: '3001234567',
            address: 'Calle 1 # 2-3',
            city: 'Bogotá',
            items: [{ product_id: productId, quantity: 1 }],
          },
        }),
    },
  ];

  // `dbQuery` is a plain `pg` client: BIGINT columns come back as strings.
  const customerIdOf = async (table: string, id: number) => {
    const [row] = await dbQuery<{ customer_id: string | null }>(
      `SELECT customer_id FROM ${table} WHERE id = $1`,
      [id]
    );
    return row.customer_id === null ? null : Number(row.customer_id);
  };

  describe.each(scenarios)('$name', ({ table, create }) => {
    it('is linked to the customer when the request carries a token', async () => {
      const token = await firebaseToken({ uid: uniq('link') });
      const customer = (await me(token)).body.data[0];

      const { status, body } = await create(token, uniq('dev'));

      expect(status).toBe(201);
      expect(await customerIdOf(table, body.data[0].id)).toBe(customer.id);
    });

    it('still works as a guest, without a token', async () => {
      const { status, body } = await create(undefined, uniq('dev'));

      expect(status).toBe(201);
      expect(await customerIdOf(table, body.data[0].id)).toBeNull();
    });

    it('is refused with an invalid token, and nothing is stored', async () => {
      const device = uniq('dev');

      const { status } = await create(await firebaseToken({ uid: uniq('x'), expiresIn: -60 }), device);

      expect(status).toBe(401);
      expect(await dbQuery(`SELECT 1 FROM ${table} WHERE device_id = $1`, [device])).toHaveLength(0);
    });
  });

  it('the customer is not duplicated by their own data', async () => {
    const uid = uniq('once');
    const token = await firebaseToken({ uid });

    await scenarios[0].create(token, uniq('dev'));
    await scenarios[1].create(token, uniq('dev'));

    expect(await dbQuery(`SELECT 1 FROM customer WHERE firebase_uid = $1`, [uid])).toHaveLength(1);
  });
});
