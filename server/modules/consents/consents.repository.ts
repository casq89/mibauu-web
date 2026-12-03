import 'server-only';
import { query } from '@/server/db/pool';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import type { UpsertConsentInput } from './consents.schemas';

export type ConsentRow = {
  id: number;
  device_id: string;
  consent_options: UpsertConsentInput['consent_options'];
  created_at: Date;
  updated_at: Date;
};

export const consentsRepository = {
  findAll: () => query<ConsentRow>(`SELECT * FROM consent ORDER BY id ASC`),

  findById: (id: number) =>
    query<ConsentRow>(`SELECT * FROM consent WHERE id = $1`, [id]),

  // A request without a customer (guest, older app) never unlinks one already set.
  upsert: (input: WithCustomer<UpsertConsentInput>) =>
    query<ConsentRow>(
      `INSERT INTO consent (device_id, consent_options, customer_id)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (device_id) DO UPDATE
         SET consent_options = EXCLUDED.consent_options,
             customer_id = COALESCE(EXCLUDED.customer_id, consent.customer_id),
             updated_at = now()
       RETURNING *`,
      [input.device_id, JSON.stringify(input.consent_options), input.customer_id ?? null]
    ),
};
