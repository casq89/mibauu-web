/**
 * Creates an admin user, or resets an existing account's password and makes it an
 * enabled admin (also signs it out everywhere). Admins can manage dashboard users.
 *
 *   yarn admin:create <email> <password>
 *
 * Uses DATABASE_URL from the environment or .env.local.
 */
import { loadEnvConfig } from '@next/env';
import { Client } from 'pg';
import { hashPassword } from '../server/auth/password';

const main = async () => {
  loadEnvConfig(process.cwd());

  const [email, password] = process.argv.slice(2);
  if (!email || !password) {
    console.error('Usage: yarn admin:create <email> <password>');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set');
    process.exit(1);
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ id: string; inserted: boolean }>(
      `INSERT INTO admin_user (email, password_hash, role)
       VALUES ($1, $2, 'admin')
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role = 'admin',
         enable = TRUE,
         token_version = admin_user.token_version + 1,
         updated_at = now()
       RETURNING id, (xmax = 0) AS inserted`,
      [email.trim().toLowerCase(), await hashPassword(password)]
    );
    const action = rows[0].inserted ? 'created' : 'password updated';
    console.warn(`Admin user ${email} ${action} (id ${rows[0].id})`);
  } finally {
    await client.end();
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
