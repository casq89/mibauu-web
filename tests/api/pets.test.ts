import { beforeAll, describe, expect, it } from 'vitest';
import { api, expectUnauthorized, getToken } from './helpers';

let token: string;

beforeAll(async () => {
  token = await getToken();
});

const pet = (deviceId: string, overrides: Record<string, unknown> = {}) => ({
  device_id: deviceId,
  name: 'Luna',
  species: 'dog',
  breed: 'Golden Retriever',
  age_years: 3,
  ...overrides,
});

const create = (body: unknown) => api('/api/mobile/pets', { method: 'POST', json: body });
const list = (deviceId: string) => api(`/api/mobile/pets?device_id=${encodeURIComponent(deviceId)}`);

describe('POST /api/mobile/pets (public)', () => {
  it('adds a pet to the device', async () => {
    const { status, body } = await create(pet('pets-create'));
    expect(status).toBe(201);
    expect(body.data).toEqual([
      expect.objectContaining({
        id: expect.any(Number),
        device_id: 'pets-create',
        name: 'Luna',
        species: 'dog',
        breed: 'Golden Retriever',
        age_years: 3,
      }),
    ]);
  });

  it('only requires the name and the species', async () => {
    const { status, body } = await create({ device_id: 'pets-minimal', name: ' Milo ', species: 'cat' });
    expect(status).toBe(201);
    expect(body.data[0]).toMatchObject({ name: 'Milo', breed: '', age_years: null });
  });

  it('validates the body', async () => {
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ device_id: '' }, /^device_id:/],
      [{ name: '  ' }, /^name:/],
      [{ name: 'x'.repeat(51) }, /^name:/],
      [{ species: 'fish' }, /^species:/],
      [{ breed: 'x'.repeat(61) }, /^breed:/],
      [{ age_years: -1 }, /^age_years:/],
      [{ age_years: 41 }, /^age_years:/],
      [{ age_years: 2.5 }, /^age_years:/],
    ];
    for (const [overrides, message] of cases) {
      const { status, body } = await create(pet('pets-invalid', overrides));
      expect(status, JSON.stringify(overrides)).toBe(400);
      expect(body.error).toMatch(message);
    }
  });

  it('allows at most 20 pets per device, also with simultaneous requests', async () => {
    const results = await Promise.all(
      Array.from({ length: 22 }, (_, i) => create(pet('pets-limit', { name: `Pet ${i}` })))
    );
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(20);
    expect(statuses.filter((s) => s === 409)).toHaveLength(2);
    expect((await list('pets-limit')).body.data).toHaveLength(20);
  });
});

describe('GET /api/mobile/pets (public)', () => {
  it('returns only the pets of the device, in the order they were added', async () => {
    const first = await create(pet('pets-list', { name: 'Primera' }));
    const second = await create(pet('pets-list', { name: 'Segunda', species: 'other' }));
    await create(pet('pets-list-other'));

    const { status, body } = await list('pets-list');
    expect(status).toBe(200);
    expect(body.data.map((p: { id: number }) => p.id)).toEqual([first.body.data[0].id, second.body.data[0].id]);
  });

  it('returns an empty list for a device without pets and requires device_id', async () => {
    expect((await list('pets-nobody')).body.data).toEqual([]);

    const missing = await api('/api/mobile/pets');
    expect(missing.status).toBe(400);
    expect(missing.body.error).toMatch(/^device_id:/);
  });
});

describe('PUT /api/mobile/pets/:id (public)', () => {
  it('replaces every field of the owner device pet', async () => {
    const created = await create(pet('pets-update'));
    const id = created.body.data[0].id;

    const { status, body } = await api(`/api/mobile/pets/${id}`, {
      method: 'PUT',
      json: { device_id: 'pets-update', name: 'Luna Mía', species: 'dog' },
    });
    expect(status).toBe(200);
    expect(body.data).toEqual([
      expect.objectContaining({ id, name: 'Luna Mía', species: 'dog', breed: '', age_years: null }),
    ]);
  });

  it('answers 404 for another device, an unknown id, and 400 for a bad id or body', async () => {
    const created = await create(pet('pets-owner'));
    const id = created.body.data[0].id;

    const otherDevice = await api(`/api/mobile/pets/${id}`, { method: 'PUT', json: pet('pets-intruder') });
    expect(otherDevice.status).toBe(404);
    expect((await list('pets-owner')).body.data[0].name).toBe('Luna');

    expect((await api('/api/mobile/pets/999999', { method: 'PUT', json: pet('pets-owner') })).status).toBe(404);
    expect((await api('/api/mobile/pets/abc', { method: 'PUT', json: pet('pets-owner') })).status).toBe(400);

    const badBody = await api(`/api/mobile/pets/${id}`, {
      method: 'PUT',
      json: pet('pets-owner', { species: 'dragon' }),
    });
    expect(badBody.status).toBe(400);
  });
});

describe('DELETE /api/mobile/pets/:id (public)', () => {
  it('deletes a pet of the owner device only', async () => {
    const created = await create(pet('pets-delete'));
    const id = created.body.data[0].id;

    const otherDevice = await api(`/api/mobile/pets/${id}?device_id=pets-intruder`, { method: 'DELETE' });
    expect(otherDevice.status).toBe(404);

    const noDevice = await api(`/api/mobile/pets/${id}`, { method: 'DELETE' });
    expect(noDevice.status).toBe(400);

    const deleted = await api(`/api/mobile/pets/${id}?device_id=pets-delete`, { method: 'DELETE' });
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual([expect.objectContaining({ id })]);
    expect((await list('pets-delete')).body.data).toEqual([]);

    const again = await api(`/api/mobile/pets/${id}?device_id=pets-delete`, { method: 'DELETE' });
    expect(again.status).toBe(404);
  });
});

describe('GET /api/pets (dashboard)', () => {
  it('requires authentication', async () => {
    await expectUnauthorized('/api/pets');
  });

  it('lists the pets of every device, newest first', async () => {
    const created = await create(pet('pets-dashboard', { name: 'Rocky' }));
    const { status, body } = await api('/api/pets', { token });
    expect(status).toBe(200);
    expect(body.data[0]).toMatchObject({ id: created.body.data[0].id, device_id: 'pets-dashboard', name: 'Rocky' });
    const ids = body.data.map((p: { id: number }) => p.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
  });
});
