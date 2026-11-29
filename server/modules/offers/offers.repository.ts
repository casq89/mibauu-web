import 'server-only';
import { query } from '@/server/db/pool';
import { buildSetClause } from '@/server/db/sql';
import type { OfferInput } from './offers.schemas';

export type OfferRow = {
  id: number;
  name: string;
  description: string;
  image: string | null;
  price: number;
  enable: boolean;
  created_at: Date;
};

const UPDATABLE_COLUMNS = ['name', 'description', 'price', 'image', 'enable'] as const;

export const offersRepository = {
  findAll: ({ onlyEnabled = false } = {}) =>
    query<OfferRow>(
      `SELECT * FROM offer
       WHERE ($1::boolean IS FALSE OR enable = TRUE)
       ORDER BY id ASC`,
      [onlyEnabled]
    ),

  findById: (id: number) =>
    query<OfferRow>(`SELECT * FROM offer WHERE id = $1`, [id]),

  findImage: async (id: number) => {
    const rows = await query<Pick<OfferRow, 'image'>>(
      `SELECT image FROM offer WHERE id = $1`,
      [id]
    );
    return rows.length ? { image: rows[0].image } : null;
  },

  insert: (input: OfferInput & { image: string }) =>
    query<OfferRow>(
      `INSERT INTO offer (name, description, price, image, enable)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [input.name, input.description, input.price, input.image, input.enable]
    ),

  update: (id: number, patch: OfferInput & { image?: string }) => {
    const { clause, values } = buildSetClause(patch, UPDATABLE_COLUMNS, 2);
    return query<OfferRow>(
      `UPDATE offer SET ${clause} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
  },

  delete: (id: number) => query(`DELETE FROM offer WHERE id = $1`, [id]),
};
