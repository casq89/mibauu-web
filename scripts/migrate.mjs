/**
 * Applies the pending db/migrations/*.sql files, in file name order, and records each one in
 * `schema_migrations` (file name + SHA-256 of its content). Run by the deploy workflow on the
 * VPS (scripts/migrate-production.sh) and locally with `yarn db:migrate`.
 *
 *   node scripts/migrate.mjs [--backup-dir <dir>] [--dry-run]
 *
 * - Needs DATABASE_URL. Plain JavaScript with only `pg`, so it runs without a build or tsx.
 * - Migrations must be idempotent and wrap their statements in BEGIN/COMMIT themselves (see
 *   docs/claude/database.md). A file that fails stops the run with exit code 1; the next ones
 *   are not applied.
 * - A file whose content changed after it was applied is an error: write a new migration.
 * - With --backup-dir, a `pg_dump -Fc` of the database is saved there before applying anything
 *   (only when something is pending); the newest 10 are kept.
 * - A Postgres advisory lock prevents two runs at the same time.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = path.join(ROOT, 'db', 'migrations');
const LOCK_ID = 727_001; // any constant shared by every run
const BACKUPS_TO_KEEP = 10;

const args = process.argv.slice(2);
const optionValue = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const backupDir = optionValue('--backup-dir');
const dryRun = args.includes('--dry-run');

const log = (message) => console.warn(`[migrate] ${message}`);

/** Same checksum on Windows (CRLF checkout) and Linux. */
const checksumOf = (sql) => createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');

const readMigrations = () =>
  readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => {
      const sql = readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8');
      return { name, sql, checksum: checksumOf(sql) };
    });

const backup = (databaseUrl, dir) => {
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const file = path.join(dir, `db_pre-migrate_${stamp}.dump`);
  execFileSync('pg_dump', ['--format=custom', `--file=${file}`, databaseUrl], { stdio: 'inherit' });
  log(`backup saved: ${file}`);

  const old = readdirSync(dir)
    .filter((name) => name.startsWith('db_pre-migrate_') && name.endsWith('.dump'))
    .sort()
    .slice(0, -BACKUPS_TO_KEEP);
  for (const name of old) rmSync(path.join(dir, name));
};

const main = async () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');

  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    const exists = (await client.query(`SELECT to_regclass('schema_migrations') IS NOT NULL AS ok`))
      .rows[0].ok;
    if (!exists && !dryRun) {
      await client.query(`
        CREATE TABLE schema_migrations (
          filename   TEXT PRIMARY KEY,
          checksum   TEXT        NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
    }

    const { rows } = exists
      ? await client.query('SELECT filename, checksum FROM schema_migrations')
      : { rows: [] };
    const applied = new Map(rows.map((row) => [row.filename, row.checksum]));
    const migrations = readMigrations();

    const changed = migrations.filter((m) => applied.has(m.name) && applied.get(m.name) !== m.checksum);
    if (changed.length > 0) {
      throw new Error(
        `already applied but changed: ${changed.map((m) => m.name).join(', ')}. ` +
          'Never edit an applied migration: add a new one.'
      );
    }

    const pending = migrations.filter((m) => !applied.has(m.name));
    if (pending.length === 0) {
      log('database is up to date');
      return;
    }
    log(`pending: ${pending.map((m) => m.name).join(', ')}`);
    if (dryRun) return;

    if (backupDir) backup(databaseUrl, backupDir);

    for (const migration of pending) {
      log(`applying ${migration.name}`);
      await client.query(migration.sql);
      await client.query('INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)', [
        migration.name,
        migration.checksum,
      ]);
    }
    log(`applied ${pending.length} migration(s)`);
  } finally {
    await client.end();
  }
};

main().catch((error) => {
  console.error(`[migrate] failed: ${error.message}`);
  process.exit(1);
});
