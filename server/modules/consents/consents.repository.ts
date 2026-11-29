import 'server-only';
import { query } from '@/server/db/pool';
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

  findByDeviceId: (deviceId: string) =>
    query<ConsentRow>(
      `SELECT * FROM consent WHERE device_id = $1 ORDER BY id ASC`,
      [deviceId]
    ),

  upsert: (input: UpsertConsentInput) =>
    query<ConsentRow>(
      `INSERT INTO consent (device_id, consent_options)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (device_id) DO UPDATE
         SET consent_options = EXCLUDED.consent_options,
             updated_at = now()
       RETURNING *`,
      [input.device_id, JSON.stringify(input.consent_options)]
    ),
};
