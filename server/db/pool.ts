import 'server-only';
import { Pool, types, type PoolClient, type QueryResultRow } from 'pg';
import { getEnv } from '@/server/config/env';

// Return BIGINT and NUMERIC as JS numbers (the legacy backend did the same and the
// clients expect numbers). Values in this domain are far below Number.MAX_SAFE_INTEGER.
types.setTypeParser(types.builtins.INT8, (value) => Number(value));
types.setTypeParser(types.builtins.NUMERIC, (value) => Number(value));

const globalForDb = globalThis as unknown as { mibauuPool?: Pool };

/** Shared pool; cached on globalThis so dev hot reloads do not leak connections. */
export const getPool = (): Pool => {
  if (!globalForDb.mibauuPool) {
    globalForDb.mibauuPool = new Pool({
      connectionString: getEnv().DATABASE_URL,
      max: 10,
    });
  }
  return globalForDb.mibauuPool;
};

export const query = async <T extends QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> => {
  const result = await getPool().query<T>(text, params);
  return result.rows;
};

/** Runs queries on one connection; same signature as `query`. */
export type Queryable = typeof query;

/**
 * Runs `work` inside a transaction: COMMIT if it resolves, ROLLBACK if it throws (the
 * error is re-thrown). Use the given `tx` for every query that must be part of it.
 */
export const withTransaction = async <T>(work: (tx: Queryable) => Promise<T>): Promise<T> => {
  const client: PoolClient = await getPool().connect();
  const tx: Queryable = async (text, params = []) => (await client.query(text, params)).rows;
  try {
    await client.query('BEGIN');
    const result = await work(tx);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};
