import 'server-only';
import { query } from '@/server/db/pool';
import { buildSetClause } from '@/server/db/sql';
import type {
  CreateProductInput,
  MobileProductsQuery,
  UpdateProductInput,
} from './products.schemas';

export type ProductRow = {
  id: number;
  code: number;
  name: string;
  description: string;
  price: number;
  stock: number;
  category_id: number | null;
  promotion: boolean;
  disccount: number;
  imagen_url: string | null;
  enable: boolean;
  created_at: Date;
};

export type ProductWithCategoryRow = ProductRow & {
  category: { name: string } | null;
};

// Same shape as the legacy `select("*, category(name)")`.
const SELECT_WITH_CATEGORY = `
  SELECT p.*,
         CASE WHEN c.id IS NULL THEN NULL ELSE json_build_object('name', c.name) END AS category
  FROM products p
  LEFT JOIN category c ON c.id = p.category_id`;

/** Filters used by the mobile app: only enabled products with stock. */
const AVAILABLE = `p.enable = TRUE AND p.stock > 0`;

const UPDATABLE_COLUMNS = [
  'code',
  'name',
  'description',
  'price',
  'stock',
  'category_id',
  'promotion',
  'disccount',
  'imagen_url',
  'enable',
] as const;

export const productsRepository = {
  findAll: () =>
    query<ProductWithCategoryRow>(`${SELECT_WITH_CATEGORY} ORDER BY p.name ASC`),

  findById: (id: number) =>
    query<ProductWithCategoryRow>(`${SELECT_WITH_CATEGORY} WHERE p.id = $1`, [id]),

  findAvailable: ({ promotion, category_id }: MobileProductsQuery) =>
    query<ProductWithCategoryRow>(
      `${SELECT_WITH_CATEGORY}
       WHERE ${AVAILABLE}
         AND ($1::boolean IS NULL OR p.promotion = $1)
         AND ($2::bigint IS NULL OR p.category_id = $2)
       ORDER BY p.name ASC`,
      [promotion ?? null, category_id ?? null]
    ),

  findAvailableById: (id: number) =>
    query<ProductWithCategoryRow>(
      `${SELECT_WITH_CATEGORY} WHERE p.id = $1 AND ${AVAILABLE}`,
      [id]
    ),

  findImageUrl: async (id: number) => {
    const rows = await query<Pick<ProductRow, 'imagen_url'>>(
      `SELECT imagen_url FROM products WHERE id = $1`,
      [id]
    );
    return rows.length ? { imagen_url: rows[0].imagen_url } : null;
  },

  insert: (input: CreateProductInput & { imagen_url: string }) =>
    query<ProductRow>(
      `INSERT INTO products
         (name, description, price, stock, category_id, promotion, disccount, imagen_url, enable)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        input.name,
        input.description,
        input.price,
        input.stock,
        input.category_id,
        input.promotion,
        input.disccount,
        input.imagen_url,
        input.enable,
      ]
    ),

  update: (id: number, patch: UpdateProductInput & { imagen_url?: string }) => {
    const { clause, values } = buildSetClause(patch, UPDATABLE_COLUMNS, 2);
    return query<ProductRow>(
      `UPDATE products SET ${clause} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
  },

  /** Atomic decrement; returns no rows when the product is missing or stock is short. */
  decrementStock: (id: number, quantity: number) =>
    query<ProductRow>(
      `UPDATE products SET stock = stock - $2
       WHERE id = $1 AND stock >= $2
       RETURNING *`,
      [id, quantity]
    ),

  delete: (id: number) => query(`DELETE FROM products WHERE id = $1`, [id]),
};
