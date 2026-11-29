import 'server-only';
import { query } from '@/server/db/pool';
import { buildSetClause } from '@/server/db/sql';
import type { CreateCategoryInput, UpdateCategoryInput } from './categories.schemas';

export type CategoryRow = {
  id: number;
  name: string;
  description: string;
  /** Image key (the service turns it into a public URL). */
  image: string | null;
  enable: boolean;
  created_at: Date;
};

type FindOptions = { onlyEnabled?: boolean };

const UPDATABLE_COLUMNS = ['name', 'description', 'image', 'enable'] as const;

export const categoriesRepository = {
  findAll: ({ onlyEnabled = false }: FindOptions = {}) =>
    query<CategoryRow>(
      `SELECT * FROM category
       WHERE ($1::boolean IS FALSE OR enable = TRUE)
       ORDER BY id ASC`,
      [onlyEnabled]
    ),

  findById: (id: number, { onlyEnabled = false }: FindOptions = {}) =>
    query<CategoryRow>(
      `SELECT * FROM category
       WHERE id = $1 AND ($2::boolean IS FALSE OR enable = TRUE)`,
      [id, onlyEnabled]
    ),

  /** null when the category does not exist; `{ image }` otherwise. */
  findImage: async (id: number) => {
    const rows = await query<Pick<CategoryRow, 'image'>>(
      `SELECT image FROM category WHERE id = $1`,
      [id]
    );
    return rows.length ? { image: rows[0].image } : null;
  },

  insert: (input: CreateCategoryInput & { image: string }) =>
    query<CategoryRow>(
      `INSERT INTO category (name, description, image, enable)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.name, input.description, input.image, input.enable]
    ),

  update: (id: number, patch: UpdateCategoryInput & { image?: string }) => {
    const { clause, values } = buildSetClause(patch, UPDATABLE_COLUMNS, 2);
    return query<CategoryRow>(
      `UPDATE category SET ${clause} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
  },

  delete: (id: number) => query(`DELETE FROM category WHERE id = $1`, [id]),
};
