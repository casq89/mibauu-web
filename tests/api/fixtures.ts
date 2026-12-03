// Shared constants between the global setup (main process) and the test files.
import type { JWK } from 'jose';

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

/** Fake Resend email API (tests/api/fake-resend.ts) and the email settings of the test server. */
export const FAKE_RESEND_PORT = 3102;
export const FAKE_RESEND = {
  apiKey: 're_test_fake',
  from: 'mibauu test <contacto@mibauu.test>',
  contactTo: 'contacto@mibauu.test',
};

/**
 * Fake of Google's public keys (tests/api/fake-firebase.ts): the test server verifies customers'
 * Firebase tokens against it, and the tests sign them with the key pair the global setup makes.
 */
export const FAKE_FIREBASE_PORT = 3103;
export const FAKE_FIREBASE = { projectId: 'mibauu-test', keyId: 'test-key-1' };

/** Deep link the payment return route redirects to in the tests. */
export const TEST_RETURN_URL = 'mibauu://checkout/result';

declare module 'vitest' {
  export interface ProvidedContext {
    apiBaseUrl: string;
    /** Private key the tests sign Firebase tokens with (the fake serves its public half). */
    firebasePrivateJwk: JWK;
  }
}
