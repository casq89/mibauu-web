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

describe('GET /api/mobile/consents/:deviceId (public)', () => {
  it('returns the consents of a device, or an empty array', async () => {
    await api('/api/mobile/consents', {
      method: 'POST',
      json: { device_id: 'device-read', consent_options: options(true) },
    });

    const found = await api('/api/mobile/consents/device-read');
    expect(found.status).toBe(200);
    expect(found.body.data).toEqual([
      expect.objectContaining({ device_id: 'device-read', consent_options: options(true) }),
    ]);

    const missing = await api('/api/mobile/consents/unknown-device');
    expect(missing.body.data).toEqual([]);
  });

  it('is reachable through the legacy /functions/v1/mobile-consents path', async () => {
    const created = await api('/functions/v1/mobile-consents', {
      method: 'POST',
      json: { device_id: 'device-legacy', consent_options: options(false) },
    });
    expect(created.status).toBe(201);

    const found = await api('/functions/v1/mobile-consents/device-legacy');
    expect(found.body.data[0].device_id).toBe('device-legacy');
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

    const legacy = await api(`/functions/v1/consents/${id}`, { token });
    expect(legacy.body.data[0].id).toBe(id);
  });
});
