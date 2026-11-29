import { beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, STAFF } from './fixtures';
import { api, buildForm, expectUnauthorized, getToken, login, pngFile } from './helpers';

// User management is admin-only. Users created here are `staff`: they can use the
// rest of the dashboard API but not these endpoints.

let adminToken: string;
let staffToken: string;
let adminId: number;

let counter = 0;
const uniqueEmail = () => `user${Date.now()}-${counter++}@mibauu.test`;

const createUser = async (overrides: Record<string, unknown> = {}) => {
  const credentials = { email: uniqueEmail(), password: 'Password-123', ...overrides };
  const { status, body } = await api('/api/users', {
    method: 'POST',
    token: adminToken,
    json: { name: 'Nuevo usuario', ...credentials },
  });
  expect(status).toBe(201);
  return { user: body.data[0], credentials: credentials as { email: string; password: string } };
};

beforeAll(async () => {
  adminToken = await getToken();
  staffToken = await login(STAFF);
  adminId = (await api('/api/auth/me', { token: adminToken })).body.data.user.id;
});

describe('access control', () => {
  it('requires authentication', async () => {
    await expectUnauthorized('/api/users');
    await expectUnauthorized('/api/users', 'POST');
    await expectUnauthorized('/api/users/1', 'PUT');
    await expectUnauthorized('/api/users/1', 'DELETE');
  });

  it('forbids staff users (403) on every method', async () => {
    for (const [path, method] of [
      ['/api/users', 'GET'],
      ['/api/users', 'POST'],
      ['/api/users/1', 'GET'],
      ['/api/users/1', 'PUT'],
      ['/api/users/1', 'DELETE'],
    ]) {
      const json = method === 'POST' || method === 'PUT' ? { name: 'x' } : undefined;
      const { status, body } = await api(path, { method, token: staffToken, json });
      expect(status, `${method} ${path}`).toBe(403);
      expect(body).toEqual({ error: 'Only administrators can do this' });
    }
  });

  it('lets staff users use the rest of the dashboard API', async () => {
    expect((await api('/api/products', { token: staffToken })).status).toBe(200);
    const created = await api('/api/categories', {
      method: 'POST',
      token: staffToken,
      form: buildForm({ name: 'Created by staff' }, pngFile()),
    });
    expect(created.status).toBe(201);
  });
});

describe('/api/users', () => {
  it('lists users without secrets', async () => {
    const { status, body } = await api('/api/users', { token: adminToken });
    expect(status).toBe(200);
    expect(body.data.map((u: { email: string }) => u.email)).toEqual(
      expect.arrayContaining([ADMIN.email, STAFF.email])
    );
    for (const user of body.data) {
      expect(Object.keys(user).sort()).toEqual(
        ['created_at', 'email', 'enable', 'id', 'name', 'role', 'updated_at'].sort()
      );
    }
  });

  it('creates a staff user that can log in', async () => {
    const { user, credentials } = await createUser({ email: '  NEW.User@Mibauu.test ' });
    expect(user).toMatchObject({
      email: 'new.user@mibauu.test',
      name: 'Nuevo usuario',
      role: 'staff',
      enable: true,
    });
    expect(user).not.toHaveProperty('password_hash');

    const token = await login({ email: 'new.user@mibauu.test', password: credentials.password });
    const me = await api('/api/auth/me', { token });
    expect(me.body.data.user).toMatchObject({ id: user.id, role: 'staff' });
  });

  it('validates the input', async () => {
    const cases = [
      {},
      { email: 'not-an-email', password: 'Password-123' },
      { email: uniqueEmail(), password: 'short' },
      { email: uniqueEmail(), password: 'Password-123', enable: 'yes' },
    ];
    for (const json of cases) {
      const { status } = await api('/api/users', { method: 'POST', token: adminToken, json });
      expect(status, JSON.stringify(json)).toBe(400);
    }
  });

  it('ignores a role sent by the client', async () => {
    const { user } = await createUser({ role: 'admin' });
    expect(user.role).toBe('staff');
  });

  it('rejects a duplicated email with 409', async () => {
    const { status, body } = await api('/api/users', {
      method: 'POST',
      token: adminToken,
      json: { email: STAFF.email.toUpperCase(), password: 'Password-123' },
    });
    expect(status).toBe(409);
    expect(body).toEqual({ error: 'Email is already in use' });
  });

  it('gets a user by id as an array, and [] when missing', async () => {
    const { user } = await createUser();
    expect((await api(`/api/users/${user.id}`, { token: adminToken })).body.data).toEqual([user]);
    expect((await api('/api/users/999999', { token: adminToken })).body.data).toEqual([]);
  });
});

describe('PUT /api/users/:id', () => {
  it('updates name and email, keeping the password when it is empty', async () => {
    const { user, credentials } = await createUser();
    const email = uniqueEmail();

    const { status, body } = await api(`/api/users/${user.id}`, {
      method: 'PUT',
      token: adminToken,
      json: { name: 'Renamed', email, password: '' },
    });
    expect(status).toBe(200);
    expect(body.data[0]).toMatchObject({ id: user.id, name: 'Renamed', email });

    await login({ email, password: credentials.password });
  });

  it('changes the password and signs the user out of existing sessions', async () => {
    const { user, credentials } = await createUser();
    const oldToken = await login(credentials);

    const { status } = await api(`/api/users/${user.id}`, {
      method: 'PUT',
      token: adminToken,
      json: { password: 'Brand-New-Pass-1' },
    });
    expect(status).toBe(200);

    expect((await api('/api/products', { token: oldToken })).status).toBe(401);
    const loginOld = await api('/api/auth/login', { method: 'POST', json: credentials });
    expect(loginOld.status).toBe(401);
    await login({ email: credentials.email, password: 'Brand-New-Pass-1' });
  });

  it('disabling a user blocks its login and its current sessions immediately', async () => {
    const { user, credentials } = await createUser();
    const token = await login(credentials);

    const { body } = await api(`/api/users/${user.id}`, {
      method: 'PUT',
      token: adminToken,
      json: { enable: false },
    });
    expect(body.data[0].enable).toBe(false);

    expect((await api('/api/products', { token })).status).toBe(401);
    expect((await api('/api/auth/login', { method: 'POST', json: credentials })).status).toBe(401);

    await api(`/api/users/${user.id}`, { method: 'PUT', token: adminToken, json: { enable: true } });
    await login(credentials);
  });

  it('rejects an email already used by another user', async () => {
    const { user } = await createUser();
    const { status } = await api(`/api/users/${user.id}`, {
      method: 'PUT',
      token: adminToken,
      json: { email: STAFF.email },
    });
    expect(status).toBe(409);
  });

  it('protects the admin from locking itself out', async () => {
    const { status, body } = await api(`/api/users/${adminId}`, {
      method: 'PUT',
      token: adminToken,
      json: { enable: false },
    });
    expect(status).toBe(400);
    expect(body).toEqual({ error: 'You cannot disable your own account' });

    // Editing its own name is fine.
    const renamed = await api(`/api/users/${adminId}`, {
      method: 'PUT',
      token: adminToken,
      json: { name: 'Test admin' },
    });
    expect(renamed.status).toBe(200);
  });

  it('requires at least one field and returns 404 for unknown users', async () => {
    const { user } = await createUser();
    expect(
      (await api(`/api/users/${user.id}`, { method: 'PUT', token: adminToken, json: {} })).status
    ).toBe(400);
    expect(
      (await api('/api/users/999999', { method: 'PUT', token: adminToken, json: { name: 'x' } }))
        .status
    ).toBe(404);
  });
});

describe('DELETE /api/users/:id', () => {
  it('deletes a staff user, which can no longer log in or use its token', async () => {
    const { user, credentials } = await createUser();
    const token = await login(credentials);

    const { status, body } = await api(`/api/users/${user.id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    expect(status).toBe(200);
    expect(body).toEqual({ data: { success: true } });

    expect((await api('/api/products', { token })).status).toBe(401);
    expect((await api('/api/auth/login', { method: 'POST', json: credentials })).status).toBe(401);
    expect(
      (await api(`/api/users/${user.id}`, { method: 'DELETE', token: adminToken })).status
    ).toBe(404);
  });

  it('does not let the admin delete its own account', async () => {
    const { status, body } = await api(`/api/users/${adminId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    expect(status).toBe(400);
    expect(body).toEqual({ error: 'You cannot delete your own account' });
  });
});
