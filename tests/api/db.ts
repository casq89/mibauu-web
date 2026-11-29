import pg from 'pg';
import { DEFAULT_TEST_DATABASE_URL } from './fixtures';

/** Direct access to the test database, for checking what is actually stored. */
export const dbQuery = async <T = Record<string, unknown>>(text: string, params: unknown[] = []) => {
  const client = new pg.Client({
    connectionString: process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL,
  });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
};
