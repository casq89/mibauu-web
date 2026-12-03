import 'server-only';
import { query, type Queryable } from '@/server/db/pool';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import type { PetInput, PetSpecies } from './pets.schemas';

export type PetRow = {
  id: number;
  device_id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  age_years: number | null;
  created_at: Date;
  updated_at: Date;
};

export const petsRepository = {
  /** Dashboard: every pet, newest first. */
  findAll: () => query<PetRow>(`SELECT * FROM pet ORDER BY id DESC`),

  /** A device's pets in the order they were added. */
  findByDevice: (deviceId: string) =>
    query<PetRow>(`SELECT * FROM pet WHERE device_id = $1 ORDER BY id ASC`, [deviceId]),

  /** Serializes the creations of one device until the transaction ends (pet limit). */
  lockDevice: (tx: Queryable, deviceId: string) =>
    tx(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`pet:${deviceId}`]),

  countByDevice: async (tx: Queryable, deviceId: string) => {
    const [row] = await tx<{ count: number }>(
      `SELECT count(*)::int AS count FROM pet WHERE device_id = $1`,
      [deviceId]
    );
    return row.count;
  },

  insert: (tx: Queryable, input: WithCustomer<PetInput>) =>
    tx<PetRow>(
      `INSERT INTO pet (device_id, name, species, breed, age_years, customer_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [input.device_id, input.name, input.species, input.breed, input.age_years, input.customer_id ?? null]
    ),

  /** Only the owner device can change it: no row for another device. */
  update: (id: number, input: PetInput) =>
    query<PetRow>(
      `UPDATE pet
          SET name = $3, species = $4, breed = $5, age_years = $6, updated_at = now()
        WHERE id = $1 AND device_id = $2
        RETURNING *`,
      [id, input.device_id, input.name, input.species, input.breed, input.age_years]
    ),

  remove: (id: number, deviceId: string) =>
    query<PetRow>(`DELETE FROM pet WHERE id = $1 AND device_id = $2 RETURNING *`, [id, deviceId]),
};
