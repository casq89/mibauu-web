// Shared constants between the global setup (main process) and the test files.

export const TEST_PORT = 3100;

export const DEFAULT_TEST_DATABASE_URL =
  'postgres://mibauu:mibauu_dev@localhost:5432/mibauu_test';

export const TEST_UPLOADS_DIR = './storage/test-uploads';

export const ADMIN = { email: 'admin@mibauu.test', password: 'Sup3r-Secret!' };

/** Regular dashboard user: everything except user management. */
export const STAFF = { email: 'staff@mibauu.test', password: 'Staff-Secret-1' };

export const DISABLED_ADMIN = {
  email: 'disabled@mibauu.test',
  password: 'Sup3r-Secret!',
};

/** Fake Wompi transactions API (tests/api/fake-wompi.ts). */
export const FAKE_WOMPI_PORT = 3101;

/** Wompi keys of the test server (never real ones). */
export const FAKE_WOMPI = {
  publicKey: 'pub_test_fake',
  privateKey: 'prv_test_fake',
  integritySecret: 'test_integrity_fake',
  eventsSecret: 'test_events_fake',
};

/** Deep link the payment return route redirects to in the tests. */
export const TEST_RETURN_URL = 'mibauu://checkout/result';

declare module 'vitest' {
  export interface ProvidedContext {
    apiBaseUrl: string;
  }
}
