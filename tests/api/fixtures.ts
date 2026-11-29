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

declare module 'vitest' {
  export interface ProvidedContext {
    apiBaseUrl: string;
  }
}
