/**
 * API integration test setup (runs once, in the main process):
 *   1. Creates the test database if missing and rebuilds its schema from
 *      db/init/001_schema.sql on every run (so schema changes never leave it stale).
 *   2. Creates the test users (admin, staff, disabled).
 *   3. Starts a dedicated `next dev` server on TEST_PORT pointing at the test database,
 *      unless API_BASE_URL is set (then that already-running server is used).
 *
 * Requires the Postgres container: `docker compose up -d`.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { exportJWK, generateKeyPair } from 'jose';
import { Client } from 'pg';
import type { TestProject } from 'vitest/node';
import { hashPassword } from '../../server/auth/password';
import {
  ADMIN,
  DEFAULT_TEST_DATABASE_URL,
  DISABLED_ADMIN,
  FAKE_FIREBASE,
  FAKE_FIREBASE_PORT,
  FAKE_RESEND,
  FAKE_RESEND_PORT,
  FAKE_WOMPI,
  FAKE_WOMPI_PORT,
  STAFF,
  TEST_PORT,
  TEST_RETURN_URL,
  TEST_UPLOADS_DIR,
} from './fixtures';
import { startFakeFirebase } from './fake-firebase';
import { startFakeResend } from './fake-resend';
import { startFakeWompi } from './fake-wompi';

const ROOT = process.cwd();
const SERVER_START_TIMEOUT_MS = 120_000;

const withClient = async <T>(url: string, fn: (client: Client) => Promise<T>) => {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
};

const ensureDatabase = async (databaseUrl: string) => {
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error(`Unsafe test database name: ${name}`);

  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = '/postgres';

  await withClient(adminUrl.toString(), async (client) => {
    const { rowCount } = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name]
    );
    if (!rowCount) await client.query(`CREATE DATABASE ${name}`);
  });

  const schema = await readFile(path.join(ROOT, 'db/init/001_schema.sql'), 'utf8');
  await withClient(databaseUrl, async (client) => {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await client.query(schema);
  });
};

const resetData = (databaseUrl: string) =>
  withClient(databaseUrl, async (client) => {
    await client.query(
      `INSERT INTO admin_user (email, name, password_hash, role, enable)
       VALUES ($1, 'Test admin', $2, 'admin', TRUE),
              ($3, 'Test staff', $4, 'staff', TRUE),
              ($5, 'Disabled', $6, 'staff', FALSE)`,
      [
        ADMIN.email,
        await hashPassword(ADMIN.password),
        STAFF.email,
        await hashPassword(STAFF.password),
        DISABLED_ADMIN.email,
        await hashPassword(DISABLED_ADMIN.password),
      ]
    );
  });

const waitForServer = async (baseUrl: string, server: ChildProcess) => {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Test server exited with code ${server.exitCode}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/mobile/offers`);
      if (response.status < 500) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Test server did not start within ${SERVER_START_TIMEOUT_MS} ms`);
};

const stopServer = (server: ChildProcess) => {
  if (server.exitCode !== null || !server.pid) return;
  if (process.platform === 'win32') {
    // `next dev` spawns workers; kill the whole process tree.
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    server.kill('SIGTERM');
  }
};

export default async function setup(project: TestProject) {
  const databaseUrl = process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;

  await ensureDatabase(databaseUrl);
  await resetData(databaseUrl);

  if (process.env.API_BASE_URL) {
    project.provide('apiBaseUrl', process.env.API_BASE_URL.replace(/\/$/, ''));
    return;
  }

  const baseUrl = `http://localhost:${TEST_PORT}`;
  await rm(path.join(ROOT, TEST_UPLOADS_DIR), { recursive: true, force: true });

  const server = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules/next/dist/bin/next'), 'dev', '-p', String(TEST_PORT)],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        NEXT_DIST_DIR: '.next-test',
        DATABASE_URL: databaseUrl,
        JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
        JWT_EXPIRES_IN: '1h',
        APP_URL: baseUrl,
        UPLOADS_DIR: TEST_UPLOADS_DIR,
        PUB_TEST_KEY: FAKE_WOMPI.publicKey,
        PRV_TEST_KEY: FAKE_WOMPI.privateKey,
        INTEGRITY_TEST_KEY: FAKE_WOMPI.integritySecret,
        EVENTS_TEST_KEY: FAKE_WOMPI.eventsSecret,
        WOMPI_API_URL: `http://localhost:${FAKE_WOMPI_PORT}/v1`,
        PAYMENT_SWEEP_INTERVAL_SECONDS: '1',
        MOBILE_PAYMENT_RETURN_URL: TEST_RETURN_URL,
        RESEND_API_KEY: FAKE_RESEND.apiKey,
        RESEND_API_URL: `http://localhost:${FAKE_RESEND_PORT}`,
        EMAIL_FROM: FAKE_RESEND.from,
        CONTACT_EMAIL_TO: FAKE_RESEND.contactTo,
        FIREBASE_PROJECT_ID: FAKE_FIREBASE.projectId,
        FIREBASE_JWKS_URL: `http://localhost:${FAKE_FIREBASE_PORT}/jwks`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  // Surface server-side errors in the test output.
  server.stderr?.on('data', (chunk) => process.stderr.write(`[test-server] ${chunk}`));

  const wompi = await startFakeWompi();
  const resend = await startFakeResend();

  // A key pair per run: the fake serves the public half, the tests sign tokens with the private one.
  const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
  const publicJwk = { ...(await exportJWK(publicKey)), kid: FAKE_FIREBASE.keyId, alg: 'RS256', use: 'sig' };
  const firebase = await startFakeFirebase(publicJwk);

  try {
    await waitForServer(baseUrl, server);
  } catch (error) {
    stopServer(server);
    wompi.close();
    resend.close();
    firebase.close();
    throw error;
  }

  project.provide('apiBaseUrl', baseUrl);
  project.provide('firebasePrivateJwk', await exportJWK(privateKey));

  return async () => {
    stopServer(server);
    wompi.close();
    resend.close();
    firebase.close();
    await rm(path.join(ROOT, TEST_UPLOADS_DIR), { recursive: true, force: true });
  };
}
