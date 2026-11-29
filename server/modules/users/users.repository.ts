import 'server-only';
import { query } from '@/server/db/pool';
import { buildSetClause } from '@/server/db/sql';

export type UserRole = 'admin' | 'staff';

/** Full row, including secrets: never return it from an endpoint. */
export type UserRecord = {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  role: UserRole;
  enable: boolean;
  token_version: number;
  created_at: Date;
  updated_at: Date;
};

/** What the API exposes. */
export type PublicUser = Omit<UserRecord, 'password_hash' | 'token_version'>;

const PUBLIC_COLUMNS = 'id, email, name, role, enable, created_at, updated_at';

const UPDATABLE_COLUMNS = ['email', 'name', 'password_hash', 'enable'] as const;

type UserPatch = Partial<Pick<UserRecord, (typeof UPDATABLE_COLUMNS)[number]>>;

export const usersRepository = {
  findAll: () =>
    query<PublicUser>(`SELECT ${PUBLIC_COLUMNS} FROM admin_user ORDER BY created_at ASC, id ASC`),

  findById: async (id: number) => {
    const rows = await query<UserRecord>(`SELECT * FROM admin_user WHERE id = $1`, [id]);
    return rows[0] ?? null;
  },

  /** Without secrets; [] when missing (API contract). */
  findPublicById: (id: number) =>
    query<PublicUser>(`SELECT ${PUBLIC_COLUMNS} FROM admin_user WHERE id = $1`, [id]),

  findByEmail: async (email: string) => {
    const rows = await query<UserRecord>(`SELECT * FROM admin_user WHERE email = $1`, [email]);
    return rows[0] ?? null;
  },

  insert: (input: Pick<UserRecord, 'email' | 'name' | 'password_hash' | 'enable'>) =>
    query<PublicUser>(
      `INSERT INTO admin_user (email, name, password_hash, enable, role)
       VALUES ($1, $2, $3, $4, 'staff')
       RETURNING ${PUBLIC_COLUMNS}`,
      [input.email, input.name, input.password_hash, input.enable]
    ),

  /** A new password also invalidates every token issued before it. */
  update: (id: number, patch: UserPatch) => {
    const { clause, values } = buildSetClause(patch, UPDATABLE_COLUMNS, 2);
    const assignments = [clause, 'updated_at = now()'];
    if (patch.password_hash !== undefined) assignments.push('token_version = token_version + 1');
    return query<PublicUser>(
      `UPDATE admin_user SET ${assignments.filter(Boolean).join(', ')}
       WHERE id = $1
       RETURNING ${PUBLIC_COLUMNS}`,
      [id, ...values]
    );
  },

  delete: (id: number) => query(`DELETE FROM admin_user WHERE id = $1`, [id]),
};
