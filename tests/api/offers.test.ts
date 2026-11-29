import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { api, baseUrl, buildForm, expectUnauthorized, getToken, pngFile } from './helpers';

let token: string;

beforeAll(async () => {
  token = await getToken();
});

// Mirrors utils/offers.ts (web dashboard).
const offerFields = (overrides: Record<string, string | number | boolean> = {}) => ({
  name: 'Puppy combo',
  description: 'Food + toy',
  price: 55000,
  enable: true,
  ...overrides,
});

const createOffer = async (overrides: Record<string, string | number | boolean> = {}) => {
  const response = await api('/api/offers', {
    method: 'POST',
    token,
    form: buildForm(offerFields(overrides), pngFile()),
  });
  expect(response.status).toBe(201);
  return response.body.data[0];
};

const imageStatus = async (url: string) => (await fetch(url)).status;

describe('/api/offers', () => {
  it('requires authentication on every method', async () => {
    await expectUnauthorized('/api/offers');
    await expectUnauthorized('/api/offers', 'POST');
    await expectUnauthorized('/api/offers/1');
    await expectUnauthorized('/api/offers/1', 'PUT');
    await expectUnauthorized('/api/offers/1', 'DELETE');
  });

  it('creates an offer with its image', async () => {
    const offer = await createOffer();
    expect(offer).toMatchObject({
      id: expect.any(Number),
      name: 'Puppy combo',
      description: 'Food + toy',
      price: 55000,
      enable: true,
    });
    expect(offer.image).toMatch(new RegExp(`^${baseUrl}/api/images/`));
    expect(await imageStatus(offer.image)).toBe(200);

    const [row] = await dbQuery<{ image: string }>('SELECT image FROM offer WHERE id = $1', [offer.id]);
    expect(offer.image).toBe(`${baseUrl}/api/images/${row.image}`);
  });

  it('validates input and requires an image', async () => {
    const noImage = await api('/api/offers', {
      method: 'POST',
      token,
      form: buildForm(offerFields()),
    });
    expect(noImage.status).toBe(400);
    expect(noImage.body).toEqual({ error: 'image: is required' });

    const noName = await api('/api/offers', {
      method: 'POST',
      token,
      form: buildForm(offerFields({ name: '' }), pngFile()),
    });
    expect(noName.status).toBe(400);

    const badPrice = await api('/api/offers', {
      method: 'POST',
      token,
      form: buildForm(offerFields({ price: -10 }), pngFile()),
    });
    expect(badPrice.status).toBe(400);

    const json = await api('/api/offers', { method: 'POST', token, json: offerFields() });
    expect(json.status).toBe(400);
    expect(json.body).toEqual({ error: 'Request body must be multipart/form-data' });
  });

  it('lists all offers (including disabled) ordered by id', async () => {
    const enabled = await createOffer({ name: 'Enabled' });
    const disabled = await createOffer({ name: 'Disabled', enable: false });

    const { status, body } = await api('/api/offers', { token });
    expect(status).toBe(200);
    const ids = body.data.map((o: { id: number }) => o.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(ids).toEqual(expect.arrayContaining([enabled.id, disabled.id]));
  });

  it('gets an offer by id as an array', async () => {
    const offer = await createOffer();
    const found = await api(`/api/offers/${offer.id}`, { token });
    expect(found.body.data).toEqual([expect.objectContaining({ id: offer.id })]);

    const missing = await api('/api/offers/999999', { token });
    expect(missing.body.data).toEqual([]);
  });

  it('updates an offer keeping its image', async () => {
    const offer = await createOffer();
    const { status, body } = await api(`/api/offers/${offer.id}`, {
      method: 'PUT',
      token,
      form: buildForm(offerFields({ name: 'Renamed', price: 1000, enable: false }), offer.image),
    });
    expect(status).toBe(200);
    expect(body.data[0]).toMatchObject({
      name: 'Renamed',
      price: 1000,
      enable: false,
      image: offer.image,
    });
  });

  it('replaces the image and deletes the old file', async () => {
    const offer = await createOffer();
    const { body } = await api(`/api/offers/${offer.id}`, {
      method: 'PUT',
      token,
      form: buildForm(offerFields(), pngFile('new.png')),
    });
    expect(body.data[0].image).not.toBe(offer.image);
    expect(await imageStatus(body.data[0].image)).toBe(200);
    expect(await imageStatus(offer.image)).toBe(404);
  });

  it('returns 404 for offers that do not exist', async () => {
    const update = await api('/api/offers/999999', {
      method: 'PUT',
      token,
      form: buildForm(offerFields()),
    });
    expect(update.status).toBe(404);
    expect(update.body).toEqual({ error: 'Offer id: 999999 does not exist' });

    const remove = await api('/api/offers/999999', { method: 'DELETE', token });
    expect(remove.status).toBe(404);
  });

  it('deletes an offer and its image', async () => {
    const offer = await createOffer();
    const deleted = await api(`/api/offers/${offer.id}`, { method: 'DELETE', token });
    expect(deleted.body).toEqual({ data: { success: true } });
    expect((await api(`/api/offers/${offer.id}`, { token })).body.data).toEqual([]);
    expect(await imageStatus(offer.image)).toBe(404);
  });

  it('is reachable through the legacy /functions/v1/offers path', async () => {
    const offer = await createOffer({ name: 'Legacy offer' });
    const one = await api(`/functions/v1/offers/${offer.id}`, { token });
    expect(one.status).toBe(200);
    expect(one.body.data[0].name).toBe('Legacy offer');
  });
});
