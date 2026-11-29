-- Brings an existing database up to date with db/init/001_schema.sql (category images).
-- Safe to run more than once. Fresh databases get this from 001_schema.sql directly.
--
--   docker compose exec -T db psql -U mibauu -d mibauu < db/migrations/2026-11-28_category_image.sql

ALTER TABLE category ADD COLUMN IF NOT EXISTS image TEXT;
