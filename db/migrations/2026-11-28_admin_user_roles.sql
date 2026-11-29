-- Brings an existing database up to date with db/init/001_schema.sql (user management).
-- Safe to run more than once. Fresh databases get this from 001_schema.sql directly.
--
--   docker compose exec -T db psql -U mibauu -d mibauu < db/migrations/2026-11-28_admin_user_roles.sql

BEGIN;

ALTER TABLE admin_user ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';

-- Accounts that existed before roles were created with the CLI: they are admins.
ALTER TABLE admin_user ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE admin_user ALTER COLUMN role SET DEFAULT 'staff';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admin_user_role_check') THEN
    ALTER TABLE admin_user ADD CONSTRAINT admin_user_role_check CHECK (role IN ('admin', 'staff'));
  END IF;
END $$;

ALTER TABLE admin_user ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE admin_user ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

COMMIT;
