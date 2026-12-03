import 'server-only';
import { query, type Queryable } from '@/server/db/pool';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import type { ContactEmailStatus, CreateContactMessageInput } from './contact.schemas';

export type ContactMessageRow = {
  id: number;
  device_id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  app_version: string;
  platform: string;
  email_status: ContactEmailStatus;
  email_id: string | null;
  created_at: Date;
  updated_at: Date;
};

export const contactRepository = {
  /**
   * Serializes the messages of one device until the transaction ends, so requests sent at
   * the same time cannot all pass the limit check.
   */
  lockDevice: (tx: Queryable, deviceId: string) =>
    tx(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`contact:${deviceId}`]),

  /** Messages of the device in the last `hours` that were sent or are being sent. */
  countSince: async (tx: Queryable, deviceId: string, hours: number) => {
    const rows = await tx<{ count: number }>(
      `SELECT count(*)::int AS count FROM contact_message
        WHERE device_id = $1 AND email_status <> 'failed'
          AND created_at > now() - make_interval(hours => $2)`,
      [deviceId, hours]
    );
    return rows[0].count;
  },

  insert: (tx: Queryable, input: WithCustomer<CreateContactMessageInput>) =>
    tx<ContactMessageRow>(
      `INSERT INTO contact_message (device_id, name, email, phone, message, app_version, platform, customer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.device_id,
        input.name,
        input.email,
        input.phone,
        input.message,
        input.app_version,
        input.platform,
        input.customer_id ?? null,
      ]
    ),

  setEmailResult: (id: number, status: ContactEmailStatus, emailId: string | null) =>
    query<ContactMessageRow>(
      `UPDATE contact_message SET email_status = $2, email_id = $3, updated_at = now()
        WHERE id = $1 RETURNING *`,
      [id, status, emailId]
    ),
};
