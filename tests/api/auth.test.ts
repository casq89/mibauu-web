import { describe, expect, it } from 'vitest';
import { ADMIN, DISABLED_ADMIN, STAFF } from './fixtures';
import { api, expectUnauthorized, getToken, login } from './helpers';

const ADMIN_SESSION = { id: expect.any(Number), email: ADMIN.email, name: 'Test admin', role: 'admin' };

describe('POST /api/auth/login', () => {
  it('returns a token and the session user for valid credentials', async () => {
    const { status, body } = await api('/api/auth/login', { method: 'POST', json: ADMIN });

    expect(status).toBe(200);
    expect(body).toEqual({ token: expect.any(String), user: ADMIN_SESSION });
    expect(body.token.split('.')).toHaveLength(3); // JWT
  });

  it('normalizes the email (case and spaces)', async () => {
    const { status } = await api('/api/auth/login', {
      method: 'POST',
      json: { email: `  ${ADMIN.email.toUpperCase()} `, password: ADMIN.password },
    });
    expect(status).toBe(200);
  });

  it('rejects a wrong password with 401', async () => {
    const { status, body } = await api('/api/auth/login', {
      method: 'POST',
      json: { ...ADMIN, password: 'wrong-password' },
    });
    expect(status).toBe(401);
    expect(body).toEqual({ error: 'Invalid login credentials' });
  });

  it('rejects an unknown email with the same 401 message', async () => {
    const { status, body } = await api('/api/auth/login', {
      method: 'POST',
      json: { email: 'nobody@mibauu.test', password: 'whatever' },
    });
    expect(status).toBe(401);
    expect(body).toEqual({ error: 'Invalid login credentials' });
  });

  it('rejects a disabled admin user', async () => {
    const { status } = await api('/api/auth/login', { method: 'POST', json: DISABLED_ADMIN });
    expect(status).toBe(401);
  });

  it('validates the body', async () => {
    const missing = await api('/api/auth/login', { method: 'POST', json: {} });
    expect(missing.status).toBe(400);
    expect(missing.body.error).toMatch(/^email:/);

    const badEmail = await api('/api/auth/login', {
      method: 'POST',
      json: { email: 'not-an-email', password: 'x' },
    });
    expect(badEmail.status).toBe(400);
  });

  it('rejects a body that is not JSON', async () => {
    const form = new FormData();
    form.append('email', ADMIN.email);
    const { status, body } = await api('/api/auth/login', { method: 'POST', form });
    expect(status).toBe(400);
    expect(body).toEqual({ error: 'Request body must be valid JSON' });
  });

});

describe('legacy /functions/v1 paths', () => {
  it('are no longer served', async () => {
    expect((await api('/functions/v1/login', { method: 'POST', json: ADMIN })).status).toBe(404);
    expect((await api('/functions/v1/mobile-products')).status).toBe(404);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { status, body } = await api('/api/auth/me', { token: await getToken() });
    expect(status).toBe(200);
    expect(body).toEqual({ data: { user: ADMIN_SESSION } });
  });

  it('returns the staff role for a regular user', async () => {
    const { body } = await api('/api/auth/me', { token: await login(STAFF) });
    expect(body.data.user).toMatchObject({ email: STAFF.email, role: 'staff' });
  });

  it('requires a valid token', async () => {
    await expectUnauthorized('/api/auth/me');
  });
});
