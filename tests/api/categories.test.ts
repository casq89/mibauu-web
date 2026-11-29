import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { api, baseUrl, buildForm, expectUnauthorized, getToken, pngFile } from './helpers';

let token: string;

beforeAll(async () => {
  token = await getToken();
});

type Fields = Record<string, string | number | boolean>;

// Mirrors utils/categories.ts (web dashboard): multipart, image required on create.
const createCategory = async (fields: Fields) => {
  const response = await api('/api/categories', {
    method: 'POST',
    token,
    form: buildForm(fields, pngFile()),
  });
  expect(response.status).toBe(201);
  return response.body.data[0];
};

const updateCategory = (id: number, fields: Fields, image?: File | string) =>
  api(`/api/categories/${id}`, { method: 'PUT', token, form: buildForm(fields, image) });

const imageStatus = async (url: string) => (await fetch(url)).status;

describe('/api/categories', () => {
  it('requires authentication on every method', async () => {
    await expectUnauthorized('/api/categories');
    await expectUnauthorized('/api/categories', 'POST');
    await expectUnauthorized('/api/categories/1');
    await expectUnauthorized('/api/categories/1', 'PUT');
    await expectUnauthorized('/api/categories/1', 'DELETE');
  });

  it('creates a category with defaults and its image', async () => {
    const category = await createCategory({ name: '  Snacks ' });
    expect(category).toMatchObject({
      id: expect.any(Number),
      name: 'Snacks',
      description: '',
      enable: true,
    });
    expect(category.image).toMatch(new RegExp(`^${baseUrl}/api/images/`));
    expect(await imageStatus(category.image)).toBe(200);

    // The DB keeps only the key.
    const [row] = await dbQuery<{ image: string }>('SELECT image FROM category WHERE id = $1', [
      category.id,
    ]);
    expect(category.image).toBe(`${baseUrl}/api/images/${row.image}`);
  });

  it('rejects invalid input', async () => {
    const noImage = await api('/api/categories', {
      method: 'POST',
      token,
      form: buildForm({ name: 'No image' }),
    });
    expect(noImage.status).toBe(400);
    expect(noImage.body).toEqual({ error: 'image: is required' });

    const noName = await api('/api/categories', {
      method: 'POST',
      token,
      form: buildForm({}, pngFile()),
    });
    expect(noName.status).toBe(400);
    expect(noName.body.error).toMatch(/^name:/);

    const badEnable = await api('/api/categories', {
      method: 'POST',
      token,
      form: buildForm({ name: 'X', enable: 'yes' }, pngFile()),
    });
    expect(badEnable.status).toBe(400);

    const json = await api('/api/categories', { method: 'POST', token, json: { name: 'X' } });
    expect(json.status).toBe(400);
    expect(json.body).toEqual({ error: 'Request body must be multipart/form-data' });
  });

  it('lists categories ordered by id', async () => {
    const first = await createCategory({ name: 'List A' });
    const second = await createCategory({ name: 'List B', enable: false });

    const { status, body } = await api('/api/categories', { token });
    expect(status).toBe(200);
    const ids = body.data.map((c: { id: number }) => c.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    // The admin list includes disabled categories.
    expect(ids).toEqual(expect.arrayContaining([first.id, second.id]));
  });

  it('gets a category by id as an array (legacy contract)', async () => {
    const category = await createCategory({ name: 'By id', description: 'desc' });

    const found = await api(`/api/categories/${category.id}`, { token });
    expect(found.status).toBe(200);
    expect(found.body.data).toEqual([
      expect.objectContaining({ id: category.id, name: 'By id', image: category.image }),
    ]);

    const missing = await api('/api/categories/999999', { token });
    expect(missing.status).toBe(200);
    expect(missing.body.data).toEqual([]);

    const invalid = await api('/api/categories/abc', { token });
    expect(invalid.status).toBe(400);
    expect(invalid.body).toEqual({ error: 'Invalid category id' });
  });

  it('updates only the fields sent and keeps the image', async () => {
    const category = await createCategory({ name: 'Before', description: 'keep me' });

    // The dashboard sends the current image URL (a string) when it is not replaced.
    const { status, body } = await updateCategory(
      category.id,
      { name: 'After', enable: false },
      category.image
    );
    expect(status).toBe(200);
    expect(body.data[0]).toMatchObject({
      name: 'After',
      description: 'keep me',
      enable: false,
      image: category.image,
    });
  });

  it('replaces the image alone and deletes the old file', async () => {
    const category = await createCategory({ name: 'Image swap' });

    const { status, body } = await updateCategory(category.id, {}, pngFile('new.png'));
    expect(status).toBe(200);
    expect(body.data[0]).toMatchObject({ name: 'Image swap' });
    expect(body.data[0].image).not.toBe(category.image);
    expect(await imageStatus(body.data[0].image)).toBe(200);
    expect(await imageStatus(category.image)).toBe(404);
  });

  it('rejects empty or invalid updates and unknown ids', async () => {
    const category = await createCategory({ name: 'Update checks' });

    const empty = await updateCategory(category.id, {});
    expect(empty.status).toBe(400);
    expect(empty.body).toEqual({ error: 'At least one field is required' });

    const blankName = await updateCategory(category.id, { name: '  ' });
    expect(blankName.status).toBe(400);

    const missing = await updateCategory(999999, { name: 'x' });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'Category id: 999999 does not exist' });
  });

  it('deletes a category with its image and unlinks its products', async () => {
    const category = await createCategory({ name: 'To delete' });

    const form = buildForm(
      { name: 'Linked product', price: 10, stock: 1, category_id: category.id },
      pngFile()
    );
    const product = await api('/api/products', { method: 'POST', token, form });
    expect(product.status).toBe(201);

    const deleted = await api(`/api/categories/${category.id}`, { method: 'DELETE', token });
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({ data: { success: true } });

    const after = await api(`/api/categories/${category.id}`, { token });
    expect(after.body.data).toEqual([]);
    expect(await imageStatus(category.image)).toBe(404);

    const linked = await api(`/api/products/${product.body.data[0].id}`, { token });
    expect(linked.body.data[0]).toMatchObject({ category_id: null, category: null });

    const again = await api(`/api/categories/${category.id}`, { method: 'DELETE', token });
    expect(again.status).toBe(404);
  });

  it('is reachable through the legacy /functions/v1/categories path', async () => {
    const category = await createCategory({ name: 'Legacy' });

    const list = await api('/functions/v1/categories', { token });
    expect(list.status).toBe(200);
    expect(list.body.data.some((c: { id: number }) => c.id === category.id)).toBe(true);

    const one = await api(`/functions/v1/categories/${category.id}`, { token });
    expect(one.body.data[0].id).toBe(category.id);
  });
});
