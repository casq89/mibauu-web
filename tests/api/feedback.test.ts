import { beforeAll, describe, expect, it } from 'vitest';
import { api, expectUnauthorized, getToken } from './helpers';

let token: string;

beforeAll(async () => {
  token = await getToken();
});

const answer = (deviceId: string, overrides: Record<string, unknown> = {}) => ({
  device_id: deviceId,
  survey_id: 'app_nps',
  survey_version: 1,
  trigger: 'profile',
  nps_score: 9,
  answers: [{ question_id: 'reasons', value: ['catalog', 'promotions'] }],
  comment: 'Me encanta la app',
  app_version: '1.0.0',
  platform: 'ios',
  ...overrides,
});

const send = (body: unknown) => api('/api/mobile/feedback', { method: 'POST', json: body });

describe('POST /api/mobile/feedback (public)', () => {
  it('stores an answer with status "new"', async () => {
    const { status, body } = await send(answer('fb-create'));
    expect(status).toBe(201);
    expect(body.data).toEqual([
      expect.objectContaining({
        id: expect.any(Number),
        device_id: 'fb-create',
        survey_id: 'app_nps',
        survey_version: 1,
        trigger: 'profile',
        nps_score: 9,
        answers: [{ question_id: 'reasons', value: ['catalog', 'promotions'] }],
        comment: 'Me encanta la app',
        app_version: '1.0.0',
        platform: 'ios',
        status: 'new',
      }),
    ]);
  });

  it('only requires device, survey and score', async () => {
    const { status, body } = await send({
      device_id: 'fb-minimal',
      survey_id: 'app_nps',
      survey_version: 1,
      nps_score: 0,
    });
    expect(status).toBe(201);
    expect(body.data[0]).toMatchObject({ nps_score: 0, answers: [], comment: '', trigger: '' });
  });

  it('accepts one answer per device and survey every 24 hours', async () => {
    expect((await send(answer('fb-limit'))).status).toBe(201);

    const again = await send(answer('fb-limit', { nps_score: 3 }));
    expect(again.status).toBe(429);
    expect(again.body).toEqual({ error: expect.any(String) });

    // Another survey or another device is not limited.
    expect((await send(answer('fb-limit', { survey_id: 'order_csat' }))).status).toBe(201);
    expect((await send(answer('fb-limit-other'))).status).toBe(201);
  });

  it('stores only one of two answers sent at the same time', async () => {
    const results = await Promise.all([send(answer('fb-race')), send(answer('fb-race'))]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 429]);
  });

  it('validates the body', async () => {
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ device_id: '' }, /^device_id:/],
      [{ survey_id: undefined }, /^survey_id:/],
      [{ survey_version: 0 }, /^survey_version:/],
      [{ nps_score: 11 }, /^nps_score:/],
      [{ nps_score: -1 }, /^nps_score:/],
      [{ nps_score: 7.5 }, /^nps_score:/],
      [{ comment: 'x'.repeat(501) }, /^comment:/],
      [{ answers: [{ question_id: 'reasons', value: { nested: true } }] }, /^answers\.0\.value:/],
      [{ answers: Array.from({ length: 11 }, (_, i) => ({ question_id: `q${i}`, value: 1 })) }, /^answers:/],
    ];
    for (const [overrides, message] of cases) {
      const { status, body } = await send(answer('fb-invalid', overrides));
      expect(status, JSON.stringify(overrides)).toBe(400);
      expect(body.error).toMatch(message);
    }
  });
});

describe('/api/feedback (dashboard)', () => {
  it('requires authentication', async () => {
    await expectUnauthorized('/api/feedback');
    await expectUnauthorized('/api/feedback/1');
    await expectUnauthorized('/api/feedback/1', 'PUT');
  });

  it('lists every answer, newest first', async () => {
    const created = await send(answer('fb-list'));
    const { status, body } = await api('/api/feedback', { token });
    expect(status).toBe(200);
    expect(body.data[0].id).toBe(created.body.data[0].id);
    const ids = body.data.map((f: { id: number }) => f.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
  });

  it('gets one answer by id, or an empty array', async () => {
    const created = await send(answer('fb-get'));
    const id = created.body.data[0].id;

    const found = await api(`/api/feedback/${id}`, { token });
    expect(found.body.data).toEqual([expect.objectContaining({ id, device_id: 'fb-get' })]);

    const missing = await api('/api/feedback/999999', { token });
    expect(missing.body.data).toEqual([]);
  });

  it('changes the follow-up status', async () => {
    const created = await send(answer('fb-status', { nps_score: 2 }));
    const id = created.body.data[0].id;

    const reviewed = await api(`/api/feedback/${id}`, { method: 'PUT', token, json: { status: 'reviewed' } });
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.data).toEqual([expect.objectContaining({ id, status: 'reviewed', nps_score: 2 })]);

    const back = await api(`/api/feedback/${id}`, { method: 'PUT', token, json: { status: 'new' } });
    expect(back.body.data[0].status).toBe('new');
  });

  it('rejects an unknown status, a bad id and a missing answer', async () => {
    const created = await send(answer('fb-status-errors'));
    const id = created.body.data[0].id;

    const badStatus = await api(`/api/feedback/${id}`, { method: 'PUT', token, json: { status: 'closed' } });
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.error).toMatch(/^status:/);

    const badId = await api('/api/feedback/abc', { method: 'PUT', token, json: { status: 'reviewed' } });
    expect(badId.status).toBe(400);

    const missing = await api('/api/feedback/999999', { method: 'PUT', token, json: { status: 'reviewed' } });
    expect(missing.status).toBe(404);
  });
});
