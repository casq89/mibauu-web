import { beforeAll, describe, expect, it } from 'vitest';
import { api, expectUnauthorized, getToken } from './helpers';

let token: string;

beforeAll(async () => {
  token = await getToken();
});

const options = (enableNotifications: boolean) => [
  { id: 1, name: 'Terms', description: 'Accepts terms and conditions', enable: true },
  { id: 2, name: 'Notifications', description: 'Push notifications', enable: enableNotifications },
];

describe('POST /api/mobile/consents (public)', () => {
  it('creates the consents of a new device', async () => {
    const { status, body } = await api('/api/mobile/consents', {
      method: 'POST',
      json: { device_id: 'device-create', consent_options: options(false) },
    });
    expect(status).toBe(201);
    expect(body.data).toEqual([
      expect.objectContaining({
        id: expect.any(Number),
        device_id: 'device-create',
        consent_options: options(false),
      }),
    ]);
  });

  it('updates the same row when the device already exists (upsert)', async () => {
    const first = await api('/api/mobile/consents', {
      method: 'POST',
      json: { device_id: 'device-upsert', consent_options: options(false) },
    });
    const second = await api('/api/mobile/consents', {
      method: 'POST',
      json: { device_id: 'device-upsert', consent_options: options(true) },
    });

    expect(second.status).toBe(201);
    expect(second.body.data[0].id).toBe(first.body.data[0].id);
    expect(second.body.data[0].consent_options).toEqual(options(true));
  });

  it('validates the body', async () => {
    const noDevice = await api('/api/mobile/consents', {
      method: 'POST',
      json: { consent_options: [] },
    });
    expect(noDevice.status).toBe(400);
    expect(noDevice.body.error).toMatch(/^device_id:/);

    const badOptions = await api('/api/mobile/consents', {
      method: 'POST',
      json: { device_id: 'x', consent_options: [{ id: 'one' }] },
    });
    expect(badOptions.status).toBe(400);
  });
});

describe('GET /api/mobile/consents/:deviceId', () => {
  // Removed 2026-12-02: it exposed the consents of any install to whoever knew its device id,
  // and the app never used it (the answers live on the device).
  it('no longer exists', async () => {
    await api('/api/mobile/consents', {
      method: 'POST',
      json: { device_id: 'device-read', consent_options: options(true) },
    });

    const { status } = await api('/api/mobile/consents/device-read');

    expect(status).toBe(404);
  });
});

describe('/api/consents (admin)', () => {
  it('requires authentication', async () => {
    await expectUnauthorized('/api/consents');
    await expectUnauthorized('/api/consents/1');
  });

  it('lists all consents ordered by id', async () => {
    const { status, body } = await api('/api/consents', { token });
    expect(status).toBe(200);
    expect(body.data.length).toBeGreaterThan(0);
    const ids = body.data.map((c: { id: number }) => c.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });

  it('gets a consent by id', async () => {
    const created = await api('/api/mobile/consents', {
      method: 'POST',
      json: { device_id: 'device-admin', consent_options: options(true) },
    });
    const id = created.body.data[0].id;

    const found = await api(`/api/consents/${id}`, { token });
    expect(found.body.data).toEqual([expect.objectContaining({ id, device_id: 'device-admin' })]);
  });
});
