import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { api, baseUrl, buildForm, expectUnauthorized, getToken, pngFile } from './helpers';

let token: string;
let categoryId: number;

beforeAll(async () => {
  token = await getToken();
  const category = await api('/api/categories', {
    method: 'POST',
    token,
    form: buildForm({ name: 'Products test category' }, pngFile()),
  });
  categoryId = category.body.data[0].id;
});

// Mirrors utils/products.ts (web dashboard), including the fields it always sends.
const productFields = (overrides: Record<string, string | number | boolean> = {}) => ({
  code: 0,
  name: 'Dog food',
  description: 'Adult dog food',
  price: 45000.5,
  stock: 10,
  category_id: categoryId,
  promotion: false,
  disccount: 5,
  enable: true,
  ...overrides,
});

const createProduct = async (overrides: Record<string, string | number | boolean> = {}) => {
  const form = buildForm(productFields(overrides), pngFile());
  const response = await api('/api/products', { method: 'POST', token, form });
  expect(response.status).toBe(201);
  return response.body.data[0];
};

const imageStatus = async (url: string) => (await fetch(url)).status;

describe('/api/products', () => {
  it('requires authentication on every method', async () => {
    await expectUnauthorized('/api/products');
    await expectUnauthorized('/api/products', 'POST');
    await expectUnauthorized('/api/products/1');
    await expectUnauthorized('/api/products/1', 'PUT');
    await expectUnauthorized('/api/products/1', 'DELETE');
  });

  it('creates a product, assigns a sequential code and stores the image', async () => {
    const first = await createProduct({ name: 'Seq 1' });
    const second = await createProduct({ name: 'Seq 2' });

    expect(first).toMatchObject({
      id: expect.any(Number),
      name: 'Seq 1',
      description: 'Adult dog food',
      price: 45000.5, // NUMERIC returned as a number, not a string
      stock: 10,
      category_id: categoryId,
      promotion: false,
      disccount: 5,
      enable: true,
    });
    expect(first.code).toBeGreaterThanOrEqual(1000);
    expect(second.code).toBe(first.code + 1);

    expect(first.imagen_url).toMatch(
      new RegExp(`^${baseUrl}/api/images/[0-9a-f-]{36}\\.png$`)
    );
    const image = await fetch(first.imagen_url);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe('image/png');
  });

  it('stores only the image key in the database, not the URL', async () => {
    const product = await createProduct({ name: 'Key check' });
    const [row] = await dbQuery<{ imagen_url: string }>(
      'SELECT imagen_url FROM products WHERE id = $1',
      [product.id]
    );
    expect(row.imagen_url).toMatch(/^[0-9a-f-]{36}.png$/);
    expect(product.imagen_url).toBe(`${baseUrl}/api/images/${row.imagen_url}`);
  });

  it('returns legacy absolute image URLs unchanged and can delete those products', async () => {
    const legacyUrl = 'https://legacy.example.com/storage/mibauu/old.png';
    const [{ id }] = await dbQuery<{ id: number }>(
      `INSERT INTO products (name, price, stock, imagen_url) VALUES ('Legacy image', 1, 1, $1) RETURNING id`,
      [legacyUrl]
    );

    const found = await api(`/api/products/${id}`, { token });
    expect(found.body.data[0].imagen_url).toBe(legacyUrl);

    const deleted = await api(`/api/products/${id}`, { method: 'DELETE', token });
    expect(deleted.status).toBe(200);
  });

  it('requires an image on create', async () => {
    const { status, body } = await api('/api/products', {
      method: 'POST',
      token,
      form: buildForm(productFields(), ''),
    });
    expect(status).toBe(400);
    expect(body).toEqual({ error: 'image: is required' });
  });

  it('rejects files that are not real images, whatever their declared type', async () => {
    const fake = new File(['<script>alert(1)</script>'], 'evil.png', { type: 'image/png' });
    const { status, body } = await api('/api/products', {
      method: 'POST',
      token,
      form: buildForm(productFields(), fake),
    });
    expect(status).toBe(400);
    expect(body.error).toMatch(/JPEG, PNG or WebP/);
  });

  it('rejects images larger than 2MB', async () => {
    const png = Buffer.from(await pngFile().arrayBuffer());
    const big = new File([png, Buffer.alloc(2 * 1024 * 1024)], 'big.png', { type: 'image/png' });
    const { status, body } = await api('/api/products', {
      method: 'POST',
      token,
      form: buildForm(productFields(), big),
    });
    expect(status).toBe(400);
    expect(body.error).toMatch(/at most 2MB/);
  });

  it('validates fields', async () => {
    const cases: Record<string, string | number>[] = [
      { name: '' },
      { price: -1 },
      { price: 'abc' },
      { stock: 1.5 },
      { disccount: -3 },
      { disccount: 101 },
      { category_id: 'abc' },
    ];
    for (const overrides of cases) {
      const { status } = await api('/api/products', {
        method: 'POST',
        token,
        form: buildForm(productFields(overrides), pngFile()),
      });
      expect(status, JSON.stringify(overrides)).toBe(400);
    }
  });

  it('rejects a category that does not exist', async () => {
    const { status, body } = await api('/api/products', {
      method: 'POST',
      token,
      form: buildForm(productFields({ category_id: 999999 }), pngFile()),
    });
    expect(status).toBe(400);
    expect(body).toEqual({ error: 'Referenced record does not exist' });
  });

  it('allows a product without category', async () => {
    const product = await createProduct({ category_id: '' });
    expect(product.category_id).toBeNull();
  });

  it('lists products by name with their category name', async () => {
    await createProduct({ name: 'zz last' });
    await createProduct({ name: 'aa first' });

    const { status, body } = await api('/api/products', { token });
    expect(status).toBe(200);
    const names = body.data.map((p: { name: string }) => p.name);
    expect(names).toEqual([...names].sort((a: string, b: string) => a.localeCompare(b, 'es')));

    const withCategory = body.data.find((p: { name: string }) => p.name === 'aa first');
    expect(withCategory.category).toEqual({ name: 'Products test category' });
  });

  it('gets a product by id as an array', async () => {
    const product = await createProduct();

    const found = await api(`/api/products/${product.id}`, { token });
    expect(found.status).toBe(200);
    expect(found.body.data).toHaveLength(1);
    expect(found.body.data[0]).toMatchObject({
      id: product.id,
      category: { name: 'Products test category' },
    });

    const missing = await api('/api/products/999999', { token });
    expect(missing.body.data).toEqual([]);

    const invalid = await api('/api/products/0', { token });
    expect(invalid.status).toBe(400);
  });

  it('updates fields and keeps the image when no new file is sent', async () => {
    const product = await createProduct();

    // The dashboard sends the current image URL as a string when it is unchanged.
    const form = buildForm(
      productFields({ name: 'Updated', price: 99.99, stock: 3, code: 5555 }),
      product.imagen_url
    );
    const { status, body } = await api(`/api/products/${product.id}`, {
      method: 'PUT',
      token,
      form,
    });

    expect(status).toBe(200);
    expect(body.data[0]).toMatchObject({
      id: product.id,
      name: 'Updated',
      price: 99.99,
      stock: 3,
      code: 5555,
      imagen_url: product.imagen_url,
    });
    expect(await imageStatus(product.imagen_url)).toBe(200);
  });

  it('replaces the image and deletes the old file', async () => {
    const product = await createProduct();

    const { status, body } = await api(`/api/products/${product.id}`, {
      method: 'PUT',
      token,
      form: buildForm(productFields({ code: product.code }), pngFile('new.png')),
    });

    expect(status).toBe(200);
    const newUrl = body.data[0].imagen_url;
    expect(newUrl).not.toBe(product.imagen_url);
    expect(await imageStatus(newUrl)).toBe(200);
    expect(await imageStatus(product.imagen_url)).toBe(404);
  });

  it('keeps the code when it is not sent and rejects duplicated codes', async () => {
    const product = await createProduct();
    const other = await createProduct();

    const form = buildForm(productFields({ name: 'No code' }));
    form.delete('code');
    const kept = await api(`/api/products/${product.id}`, { method: 'PUT', token, form });
    expect(kept.body.data[0].code).toBe(product.code);

    const duplicated = await api(`/api/products/${product.id}`, {
      method: 'PUT',
      token,
      form: buildForm(productFields({ code: other.code })),
    });
    expect(duplicated.status).toBe(409);
  });

  it('returns 404 when updating a product that does not exist', async () => {
    const { status, body } = await api('/api/products/999999', {
      method: 'PUT',
      token,
      form: buildForm(productFields({ code: 7777 })),
    });
    expect(status).toBe(404);
    expect(body).toEqual({ error: 'Product id: 999999 does not exist' });
  });

  it('deletes a product and its image', async () => {
    const product = await createProduct();

    const deleted = await api(`/api/products/${product.id}`, { method: 'DELETE', token });
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({ data: { success: true } });

    expect((await api(`/api/products/${product.id}`, { token })).body.data).toEqual([]);
    expect(await imageStatus(product.imagen_url)).toBe(404);

    const again = await api(`/api/products/${product.id}`, { method: 'DELETE', token });
    expect(again.status).toBe(404);
  });

  it('is reachable through the legacy /functions/v1/products path', async () => {
    const created = await api('/functions/v1/products', {
      method: 'POST',
      token,
      form: buildForm(productFields({ name: 'Legacy product' }), pngFile()),
    });
    expect(created.status).toBe(201);
    const id = created.body.data[0].id;

    const one = await api(`/functions/v1/products/${id}`, { token });
    expect(one.body.data[0].name).toBe('Legacy product');

    const deleted = await api(`/functions/v1/products/${id}`, { method: 'DELETE', token });
    expect(deleted.status).toBe(200);
  });
});

describe('GET /api/images/:name', () => {
  it('returns 404 for unknown or malformed names', async () => {
    expect(await imageStatus(`${baseUrl}/api/images/00000000-0000-0000-0000-000000000000.png`)).toBe(404);
    expect(await imageStatus(`${baseUrl}/api/images/..%2F..%2Fpackage.json`)).toBe(404);
    expect(await imageStatus(`${baseUrl}/api/images/not-an-image.txt`)).toBe(404);
  });
});
