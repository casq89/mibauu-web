import 'server-only';
import { query } from '@/server/db/pool';

export type CustomerRow = {
  id: number;
  firebase_uid: string;
  email: string | null;
  display_name: string;
  is_anonymous: boolean;
  created_at: Date;
  updated_at: Date;
};

export const customersRepository = {
  findByUid: async (uid: string) =>
    (await query<CustomerRow>(`SELECT * FROM customer WHERE firebase_uid = $1`, [uid]))[0] ?? null,

  /** Concurrent first requests of a new uid end up with one row (the unique key decides). */
  insert: async (uid: string, email: string | null, displayName: string, isAnonymous: boolean) =>
    (
      await query<CustomerRow>(
        `INSERT INTO customer (firebase_uid, email, display_name, is_anonymous)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (firebase_uid) DO UPDATE
           SET email = EXCLUDED.email, is_anonymous = EXCLUDED.is_anonymous, updated_at = now()
         RETURNING *`,
        [uid, email, displayName, isAnonymous]
      )
    )[0],

  /** Follows the token: the account got its email, or the anonymous session became an account. */
  syncFromToken: async (id: number, email: string | null, isAnonymous: boolean) =>
    (
      await query<CustomerRow>(
        `UPDATE customer SET email = $2, is_anonymous = $3, updated_at = now()
          WHERE id = $1
          RETURNING *`,
        [id, email, isAnonymous]
      )
    )[0],

  updateName: async (id: number, displayName: string) =>
    (
      await query<CustomerRow>(
        `UPDATE customer SET display_name = $2, updated_at = now() WHERE id = $1 RETURNING *`,
        [id, displayName]
      )
    )[0],
};
