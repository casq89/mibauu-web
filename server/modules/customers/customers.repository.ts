import 'server-only';
import { query, type Queryable } from '@/server/db/pool';

export type CustomerRow = {
  id: number;
  firebase_uid: string;
  email: string | null;
  display_name: string;
  is_anonymous: boolean;
  created_at: Date;
  updated_at: Date;
};

export type MovedCounts = {
  orders: number;
  pets: number;
  consents: number;
  feedback: number;
  contact_messages: number;
};

/** Orders the shop still has to handle: their shipping data cannot be erased yet. */
const IN_PROGRESS = `('awaiting_payment', 'pending', 'confirmed', 'shipped')`;

export const customersRepository = {
  /** Same as `findByUid`, inside a transaction. */
  findByUidIn: async (tx: Queryable, uid: string) =>
    (await tx<CustomerRow>(`SELECT * FROM customer WHERE firebase_uid = $1`, [uid]))[0] ?? null,

  /** Holds the customer row until the transaction ends (a concurrent order waits for it). */
  lock: (tx: Queryable, id: number) => tx(`SELECT 1 FROM customer WHERE id = $1 FOR UPDATE`, [id]),

  hasOrdersInProgress: async (tx: Queryable, id: number) =>
    (
      await tx<{ found: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM orders WHERE customer_id = $1 AND status IN ${IN_PROGRESS}) AS found`,
        [id]
      )
    )[0].found,

  /**
   * Erases the customer's personal data. Pets, consents, opinions and contact messages are
   * deleted; orders stay for the books with nothing that identifies the customer (they are
   * unlinked by the foreign key when the customer row goes).
   */
  deleteAccount: async (tx: Queryable, id: number) => {
    await tx(`DELETE FROM pet WHERE customer_id = $1`, [id]);
    await tx(`DELETE FROM consent WHERE customer_id = $1`, [id]);
    await tx(`DELETE FROM feedback WHERE customer_id = $1`, [id]);
    await tx(`DELETE FROM contact_message WHERE customer_id = $1`, [id]);
    await tx(
      `UPDATE orders
          SET first_name = '', last_name = '', email = '', phone = '', address = '', city = '',
              notes = '', device_id = 'deleted'
        WHERE customer_id = $1`,
      [id]
    );
    await tx(`DELETE FROM customer WHERE id = $1`, [id]);
  },

  /** Gives everything linked to `fromId` to `toId` and removes `fromId`. */
  moveAndRemove: async (tx: Queryable, fromId: number, toId: number): Promise<MovedCounts> => {
    const [moved] = await tx<MovedCounts>(
      `WITH o AS (UPDATE orders SET customer_id = $2 WHERE customer_id = $1 RETURNING 1),
            p AS (UPDATE pet SET customer_id = $2 WHERE customer_id = $1 RETURNING 1),
            c AS (UPDATE consent SET customer_id = $2 WHERE customer_id = $1 RETURNING 1),
            f AS (UPDATE feedback SET customer_id = $2 WHERE customer_id = $1 RETURNING 1),
            m AS (UPDATE contact_message SET customer_id = $2 WHERE customer_id = $1 RETURNING 1)
       SELECT (SELECT count(*) FROM o)::int AS orders,
              (SELECT count(*) FROM p)::int AS pets,
              (SELECT count(*) FROM c)::int AS consents,
              (SELECT count(*) FROM f)::int AS feedback,
              (SELECT count(*) FROM m)::int AS contact_messages`,
      [fromId, toId]
    );
    await tx(`DELETE FROM customer WHERE id = $1`, [fromId]);
    return moved;
  },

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
