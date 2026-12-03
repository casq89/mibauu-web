# Database

Read before changing the schema, writing SQL in a repository, or touching `db/`.

The original hosted database is **not accessible**, so the schema was rebuilt from the legacy backend code.

- `docker-compose.yml` → `db` service, `postgres:17-alpine` (same major as the original), port `5432`, volume `db-data`, **ICU `es` collation** (Alpine's default collation sorts by byte value). Shell: `docker compose exec db psql -U mibauu -d mibauu`.
- `db/init/001_schema.sql` → tables `category`, `products`, `offer`, `consent`, `admin_user`, `orders`, `order_item`, `payment`, `feedback`, `pet`, `contact_message`; sequence `product_code` (starts at 1000, default of `products.code`) and `get_next_product_code()`.
- `db/init/002_seed.sql` → development sample data (no admin user: create one with `yarn admin:create`; no orders).
- Init scripts **only run when the volume is empty**. Rebuild from scratch: `docker compose down -v && docker compose up -d`.
- **Schema changes**: keep `001_schema.sql` as the source of truth (fresh databases, tests) **and** add a script to `db/migrations/` named `YYYY-MM-DD_<name>.sql` (applied in file name order) for existing databases. Each migration must be **idempotent** (`IF NOT EXISTS`, guarded `DO` blocks), wrap its statements in its own `BEGIN`/`COMMIT`, and work with the code that is still running (add first, remove in a later deploy). **Never edit a migration once pushed**: write a new one.
- **Runner** (`scripts/migrate.mjs`, plain JS + `pg`): applies the pending files and records each one in `schema_migrations` (`filename`, `checksum` = SHA-256 of the content with LF line endings, `applied_at`); a changed checksum is an error; a Postgres advisory lock prevents two runs at once; `--dry-run` lists the pending files without writing; `--backup-dir` takes a `pg_dump -Fc` first when something is pending (keeps 10). Locally: `yarn db:migrate` (reads `.env.local`). In production the deploy workflow runs it (see `production.md`). Verified 2026-12-01: an old-schema database migrated with all the files ends up identical (columns, constraints, indexes) to one created from `001_schema.sql`.
- Column names keep the legacy typos `disccount` and `imagen_url` (API contract).
- `pg` returns INT8/NUMERIC as strings by default; `server/db/pool.ts` parses them to numbers.

## Data model

- **products**: `id`, `code` (unique), `name`, `description`, `price` NUMERIC(12,2), `stock` (≥ 0), `category_id` (FK → `category.id`, ON UPDATE CASCADE, ON DELETE SET NULL), `promotion`, `disccount`, `imagen_url` (image key), `enable`, `created_at`
- **category**: `id`, `name`, `description`, `image` (image key), `enable`, `created_at`
- **offer**: `id`, `name`, `description`, `image` (image key), `price`, `enable`, `created_at`
- **consent**: `id`, `device_id` (unique), `consent_options` JSONB, `created_at`, `updated_at`
- **orders**: `id`, `device_id`, `first_name`, `last_name`, `email`, `phone`, `address`, `city`, `notes`, `status` (`awaiting_payment`|`pending`|`confirmed`|`shipped`|`delivered`|`cancelled`), `total`, `access_token_hash` (never returned), `created_at`, `updated_at`. API responses embed `items` and `payments` (dashboard) or the latest `payment` (app)
- **order_item**: `id`, `order_id` (FK, ON DELETE CASCADE), `product_id` (FK → products, ON DELETE SET NULL), `product_name`, `original_price`, `unit_price`, `quantity`, `subtotal`
- **payment**: `id`, `order_id` (FK, ON DELETE CASCADE), `provider` (`wompi`), `reference` (unique), `amount_in_cents`, `currency`, `status` (`CREATED`|`PENDING`|`APPROVED`|`DECLINED`|`VOIDED`|`ERROR`|`EXPIRED`), `transaction_id`, `payment_method_type`, `status_message`, `expires_at`, `created_at`, `updated_at`. Migration: `db/migrations/2026-12-01_payments.sql` (also widens the `orders.status` check and adds `access_token_hash`)
- **feedback**: `id`, `device_id`, `survey_id`, `survey_version`, `trigger`, `nps_score` (0–10), `answers` JSONB, `comment`, `app_version`, `platform`, `status` (`new`|`reviewed`|`resolved`), `created_at`, `updated_at`; index on (`device_id`, `survey_id`, `created_at`). Migration: `db/migrations/2026-12-01_feedback.sql`
- **pet**: `id`, `device_id`, `name`, `species` (`dog`|`cat`|`other`), `breed`, `age_years` (0–40, nullable), `created_at`, `updated_at`; index on `device_id`. Migration: `db/migrations/2026-12-01_pets.sql`
- **contact_message**: `id`, `device_id`, `name`, `email` (the customer's, reply-to), `phone`, `message`, `app_version`, `platform`, `email_status` (`pending`|`sent`|`failed`), `email_id` (Resend's id), `created_at`, `updated_at`; index on (`device_id`, `created_at`). Migration: `db/migrations/2026-12-02_contact_messages.sql`
- **customer**: `id`, `firebase_uid` (unique), `email` (nullable, lowercase), `display_name`, `is_anonymous`, `created_at`, `updated_at`. Migration: `db/migrations/2026-12-02_customers.sql`, which also adds the nullable `customer_id` (FK → `customer`, ON DELETE SET NULL) to `consent`, `orders`, `feedback`, `pet` and `contact_message`.
- **admin_user**: `id`, `email` (unique, lowercase), `name`, `password_hash`, `role` (`admin`|`staff`), `enable`, `token_version`, `created_at`, `updated_at`
