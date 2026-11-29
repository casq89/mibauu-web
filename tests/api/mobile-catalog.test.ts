import { beforeAll, describe, expect, it } from 'vitest';
import { api, buildForm, getToken, pngFile } from './helpers';

// Public endpoints used by the mobile app: only enabled items (and products with stock).

let token: string;
let enabledCategory: { id: number; image: string };
let disabledCategory: { id: number };
const products: Record<string, { id: number; stock: number }> = {};

const createProduct = async (
  key: string,
  fields: Record<string, string | number | boolean>
) => {
  const form = buildForm(
    {
      name: `Mobile ${key}`,
      description: '',
      price: 1000,
      stock: 5,
      category_id: enabledCategory.id,
      promotion: false,
      disccount: 0,
      enable: true,
      ...fields,
    },
    pngFile()
  );
  const response = await api('/api/products', { method: 'POST', token, form });
  expect(response.status).toBe(201);
  products[key] = response.body.data[0];
};

const idsOf = (rows: { id: number }[]) => rows.map((row) => row.id);

beforeAll(async () => {
  token = await getToken();

  const categoryA = await api('/api/categories', {
    method: 'POST',
    token,
    form: buildForm({ name: 'Mobile enabled category' }, pngFile()),
  });
  enabledCategory = categoryA.body.data[0];

  const categoryB = await api('/api/categories', {
    method: 'POST',
    token,
    form: buildForm({ name: 'Mobile disabled category', enable: false }, pngFile()),
  });
  disabledCategory = categoryB.body.data[0];

  await createProduct('regular', {});
  await createProduct('promo', { promotion: true });
  await createProduct('disabled', { enable: false });
  await createProduct('noStock', { stock: 0 });
  await createProduct('otherCategory', { category_id: disabledCategory.id });
  await createProduct('forPurchase', { stock: 3 });
});

describe('GET /api/mobile/products', () => {
  it('lists only enabled products with stock, ordered by name', async () => {
    const { status, body } = await api('/api/mobile/products');
    expect(status).toBe(200);

    const ids = idsOf(body.data);
    expect(ids).toEqual(
      expect.arrayContaining([products.regular.id, products.promo.id, products.forPurchase.id])
    );
    expect(ids).not.toContain(products.disabled.id);
    expect(ids).not.toContain(products.noStock.id);

    for (const product of body.data) {
      expect(product.enable).toBe(true);
      expect(product.stock).toBeGreaterThan(0);
      expect(product).toHaveProperty('category');
    }
    const names = body.data.map((p: { name: string }) => p.name);
    expect(names).toEqual([...names].sort((a: string, b: string) => a.localeCompare(b, 'es')));
  });

  it('filters by promotion', async () => {
    const promo = await api('/api/mobile/products?promotion=true');
    expect(idsOf(promo.body.data)).toContain(products.promo.id);
    expect(promo.body.data.every((p: { promotion: boolean }) => p.promotion)).toBe(true);

    const regular = await api('/api/mobile/products?promotion=false');
    expect(idsOf(regular.body.data)).not.toContain(products.promo.id);
  });

  it('filters by category_id', async () => {
    const { body } = await api(`/api/mobile/products?category_id=${disabledCategory.id}`);
    expect(idsOf(body.data)).toEqual([products.otherCategory.id]);
  });

  it('rejects invalid filters', async () => {
    expect((await api('/api/mobile/products?promotion=maybe')).status).toBe(400);
    expect((await api('/api/mobile/products?category_id=abc')).status).toBe(400);
  });

  it('gets an available product by id, and [] for unavailable ones', async () => {
    const found = await api(`/api/mobile/products/${products.regular.id}`);
    expect(found.body.data).toEqual([
      expect.objectContaining({
        id: products.regular.id,
        category: { name: 'Mobile enabled category' },
      }),
    ]);

    expect((await api(`/api/mobile/products/${products.disabled.id}`)).body.data).toEqual([]);
    expect((await api(`/api/mobile/products/${products.noStock.id}`)).body.data).toEqual([]);
  });

  it('is reachable through the legacy /functions/v1/mobile-products path', async () => {
    const { status, body } = await api('/functions/v1/mobile-products?promotion=true');
    expect(status).toBe(200);
    expect(idsOf(body.data)).toContain(products.promo.id);
  });

  it('sends the legacy CORS headers', async () => {
    const { headers } = await api('/api/mobile/products');
    expect(headers.get('access-control-allow-origin')).toBe('*');
  });
});

describe('PUT /api/mobile/products/:id (stock purchase)', () => {
  it('subtracts the purchased quantity', async () => {
    const { status, body } = await api(`/api/mobile/products/${products.forPurchase.id}`, {
      method: 'PUT',
      json: { stock: 2 },
    });
    expect(status).toBe(200);
    expect(body.data[0]).toMatchObject({ id: products.forPurchase.id, stock: 1 });
  });

  it('rejects buying more than the available stock without changing it', async () => {
    const { status, body } = await api(`/api/mobile/products/${products.forPurchase.id}`, {
      method: 'PUT',
      json: { stock: 5 },
    });
    expect(status).toBe(400);
    expect(body.error).toMatch(/does not have enough stock/);

    const check = await api(`/api/products/${products.forPurchase.id}`, { token });
    expect(check.body.data[0].stock).toBe(1);
  });

  it('works through the legacy path and can reach zero stock', async () => {
    const { status, body } = await api(
      `/functions/v1/mobile-products/${products.forPurchase.id}`,
      { method: 'PUT', json: { stock: 1 } }
    );
    expect(status).toBe(200);
    expect(body.data[0].stock).toBe(0);

    // Out of stock: no longer visible to the mobile app.
    const list = await api('/api/mobile/products');
    expect(idsOf(list.body.data)).not.toContain(products.forPurchase.id);
  });

  it('validates the quantity and the product', async () => {
    for (const stock of [0, -1, 1.5, '2']) {
      const { status } = await api(`/api/mobile/products/${products.regular.id}`, {
        method: 'PUT',
        json: { stock },
      });
      expect(status, String(stock)).toBe(400);
    }

    const missing = await api('/api/mobile/products/999999', {
      method: 'PUT',
      json: { stock: 1 },
    });
    expect(missing.status).toBe(404);
  });
});

describe('GET /api/mobile/categories', () => {
  it('lists only enabled categories', async () => {
    const { status, body } = await api('/api/mobile/categories');
    expect(status).toBe(200);
    const ids = idsOf(body.data);
    expect(ids).toContain(enabledCategory.id);
    expect(ids).not.toContain(disabledCategory.id);
    expect(body.data.every((c: { enable: boolean }) => c.enable)).toBe(true);
    // Same absolute image URLs as the admin API.
    const category = body.data.find((c: { id: number }) => c.id === enabledCategory.id);
    expect(category.image).toBe(enabledCategory.image);
    expect(category.image).toContain('/api/images/');
  });

  it('gets an enabled category by id, and [] for disabled ones', async () => {
    const found = await api(`/api/mobile/categories/${enabledCategory.id}`);
    expect(idsOf(found.body.data)).toEqual([enabledCategory.id]);

    const hidden = await api(`/api/mobile/categories/${disabledCategory.id}`);
    expect(hidden.body.data).toEqual([]);

    const legacy = await api(`/functions/v1/mobile-categories/${enabledCategory.id}`);
    expect(idsOf(legacy.body.data)).toEqual([enabledCategory.id]);
  });
});

describe('GET /api/mobile/offers', () => {
  it('lists only enabled offers ordered by id', async () => {
    const create = (name: string, enable: boolean) =>
      api('/api/offers', {
        method: 'POST',
        token,
        form: buildForm({ name, description: '', price: 10, enable }, pngFile()),
      });
    const enabled = (await create('Mobile enabled offer', true)).body.data[0];
    const disabled = (await create('Mobile disabled offer', false)).body.data[0];

    const { status, body } = await api('/api/mobile/offers');
    expect(status).toBe(200);
    const ids = idsOf(body.data);
    expect(ids).toContain(enabled.id);
    expect(ids).not.toContain(disabled.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));

    const legacy = await api('/functions/v1/mobile-offer');
    expect(idsOf(legacy.body.data)).toContain(enabled.id);
  });
});
