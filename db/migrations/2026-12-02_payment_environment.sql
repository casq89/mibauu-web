-- Brings an existing database up to date with db/init/001_schema.sql (Wompi environments).
-- Safe to run more than once. Fresh databases get this from 001_schema.sql directly.
--
-- Every payment attempt records the Wompi environment it was made in ('test' = sandbox,
-- 'prod' = real money). Attempts made before this column existed were all sandbox ones.

BEGIN;

ALTER TABLE payment ADD COLUMN IF NOT EXISTS environment TEXT NOT NULL DEFAULT 'test';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_environment_check') THEN
    ALTER TABLE payment ADD CONSTRAINT payment_environment_check CHECK (environment IN ('test', 'prod'));
  END IF;
END $$;

COMMIT;
