import { afterEach, describe, expect, it } from 'vitest';
import { dbQuery } from './db';
import { FAKE_RESEND, FAKE_RESEND_PORT } from './fixtures';
import { api, baseUrl } from './helpers';

const RESEND = `http://localhost:${FAKE_RESEND_PORT}`;

type SentEmail = {
  id: string;
  headers: Record<string, string>;
  body: { from: string; to: string[]; subject: string; html: string; text: string; reply_to?: string };
};

/** Emails the fake Resend received for this device's messages (matched by the message id). */
const emailsFor = async (messageId: number) => {
  const { data } = (await (await fetch(`${RESEND}/__test/emails`)).json()) as { data: SentEmail[] };
  return data.filter((email) => email.headers['idempotency-key'] === `contact-message/${messageId}`);
};

const setResendFailing = (fail: boolean) =>
  fetch(`${RESEND}/__test/fail`, { method: 'POST', body: JSON.stringify({ fail }) });

const contact = (deviceId: string, overrides: Record<string, unknown> = {}) => ({
  device_id: deviceId,
  name: 'Ana Pérez',
  email: 'Ana@Example.com',
  phone: '3001234567',
  message: '¿Tienen arena para gato sin aroma?',
  app_version: '1.2.0',
  platform: 'android',
  ...overrides,
});

const send = (body: unknown) => api('/api/mobile/contact', { method: 'POST', json: body });

afterEach(async () => {
  await setResendFailing(false);
});

describe('POST /api/mobile/contact (public)', () => {
  it('stores the message and emails it to the store inbox with the customer as reply-to', async () => {
    const { status, body } = await send(contact('ct-create'));
    expect(status).toBe(201);
    expect(body.data).toEqual([
      expect.objectContaining({
        id: expect.any(Number),
        device_id: 'ct-create',
        name: 'Ana Pérez',
        email: 'ana@example.com',
        phone: '3001234567',
        message: '¿Tienen arena para gato sin aroma?',
        app_version: '1.2.0',
        platform: 'android',
        email_status: 'sent',
        email_id: expect.stringMatching(/^fake-email-/),
      }),
    ]);

    const [email] = await emailsFor(body.data[0].id);
    expect(email.headers.authorization).toBe(`Bearer ${FAKE_RESEND.apiKey}`);
    expect(email.body).toMatchObject({
      from: FAKE_RESEND.from,
      to: [FAKE_RESEND.contactTo],
      reply_to: 'ana@example.com',
      subject: 'Contacto desde la app: Ana Pérez',
    });
    expect(email.body.text).toContain('¿Tienen arena para gato sin aroma?');
    expect(email.body.html).toContain('3001234567');
  });

  it('only requires device, name, email and message', async () => {
    const { status, body } = await send({
      device_id: 'ct-minimal',
      name: 'Luis',
      email: 'luis@example.com',
      message: 'Hola',
    });
    expect(status).toBe(201);
    expect(body.data[0]).toMatchObject({ phone: '', app_version: '', platform: '', email_status: 'sent' });
  });

  it('never takes the recipient from the request', async () => {
    const { status, body } = await send(
      contact('ct-recipient', { to: 'victim@example.com', from: 'ceo@example.com' })
    );
    expect(status).toBe(201);
    const [email] = await emailsFor(body.data[0].id);
    expect(email.body.to).toEqual([FAKE_RESEND.contactTo]);
    expect(email.body.from).toBe(FAKE_RESEND.from);
  });

  it('escapes HTML and keeps the subject on one line', async () => {
    const { body } = await send(
      contact('ct-escape', {
        name: 'Eve\nBcc: x@example.com',
        message: '<a href="https://evil.example">Gana un premio</a>',
      })
    );
    const [email] = await emailsFor(body.data[0].id);
    expect(email.body.subject).toBe('Contacto desde la app: Eve Bcc: x@example.com');
    expect(email.body.html).not.toContain('<a href');
    expect(email.body.html).toContain('&lt;a href=&quot;https://evil.example&quot;&gt;');
  });

  it('accepts 3 messages per device every 24 hours', async () => {
    for (let i = 0; i < 3; i++) expect((await send(contact('ct-limit'))).status).toBe(201);

    const fourth = await send(contact('ct-limit'));
    expect(fourth.status).toBe(429);
    expect(fourth.body).toEqual({ error: expect.any(String) });

    // Another device is not limited.
    expect((await send(contact('ct-limit-other'))).status).toBe(201);

    // Messages older than 24 hours no longer count.
    await dbQuery(
      `UPDATE contact_message SET created_at = now() - interval '25 hours'
        WHERE id = (SELECT min(id) FROM contact_message WHERE device_id = 'ct-limit')`
    );
    expect((await send(contact('ct-limit'))).status).toBe(201);
  });

  it('accepts only 3 of several messages sent at the same time', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => send(contact('ct-race'))));
    expect(results.map((r) => r.status).sort()).toEqual([201, 201, 201, 429, 429]);
  });

  it('answers 502 when Resend fails, keeps the message as failed and does not count it', async () => {
    await setResendFailing(true);
    const failed = await send(contact('ct-fail'));
    expect(failed.status).toBe(502);
    expect(failed.body).toEqual({ error: expect.any(String) });

    const rows = await dbQuery<{ email_status: string; email_id: string | null }>(
      `SELECT email_status, email_id FROM contact_message WHERE device_id = 'ct-fail'`
    );
    expect(rows).toEqual([{ email_status: 'failed', email_id: null }]);

    await setResendFailing(false);
    for (let i = 0; i < 3; i++) expect((await send(contact('ct-fail'))).status).toBe(201);
  });

  it('validates the body', async () => {
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ device_id: '' }, /^device_id:/],
      [{ name: '   ' }, /^name:/],
      [{ name: 'x'.repeat(101) }, /^name:/],
      [{ email: 'not-an-email' }, /^email:/],
      [{ email: undefined }, /^email:/],
      [{ phone: '1'.repeat(31) }, /^phone:/],
      [{ message: '' }, /^message:/],
      [{ message: 'x'.repeat(2001) }, /^message:/],
    ];
    for (const [overrides, message] of cases) {
      const { status, body } = await send(contact('ct-invalid', overrides));
      expect(status, JSON.stringify(overrides)).toBe(400);
      expect(body.error).toMatch(message);
    }
    const stored = await dbQuery(`SELECT 1 FROM contact_message WHERE device_id = 'ct-invalid'`);
    expect(stored).toEqual([]);
  });

  it('rejects a body that is not JSON', async () => {
    const response = await fetch(`${baseUrl}/api/mobile/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'not json',
    });
    expect(response.status).toBe(400);
  });
});
