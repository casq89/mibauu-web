# Backend rules (server/)

Read before changing anything under `server/` or `app/api/`. Payments have their own file (`payments.md`).

## Conventions

- **Layers**: route handler → service → repository. Handlers only parse/validate input and shape the response; business rules (existence checks, image lifecycle, stock) live in services; SQL lives in repositories (`server/modules/<resource>/<resource>.{schemas,repository,service}.ts`). Keep this split when adding endpoints.
- **Every handler is wrapped** in `handle()` (public), `handleAuthed()` (requires `Authorization: Bearer <jwt>`; gives `ctx.user`) or `handleAdmin()`. Throw `HttpError` (`badRequest`, `notFound`, `conflict`, `tooManyRequests`, `serviceUnavailable`, ...) instead of building error responses. Postgres client errors are mapped (FK `23503`→400, unique `23505`→409, check `23514`→400, `22P02`→400); anything else → 500 `Internal server error` and is logged.
- **Validation** with zod via `validate(schema, input)`; the error message is `"<field>: <issue>"`. Multipart fields go through helpers in `server/http/form-schemas.ts` (`"true"` → true, `""` → null for optional ids).
- **SQL**: parameterized queries only. Column names in dynamic UPDATEs come from a whitelist (`buildSetClause`), never from input. Multi-statement work uses `withTransaction(tx => ...)` (`server/db/pool.ts`).
- **Next 15 route params are async**: `const { id } = await params;` then `parseId(id, 'product')`.
- **Server modules import `server-only`**, except `server/auth/password.ts`, which is reused by scripts and the test setup. Because of that, `instrumentation.ts` cannot import them.
- **Env** is zod-validated and read lazily with `getEnv()` (`server/config/env.ts`), so `next build` needs no runtime secrets.

## Images

Max 2MB, JPEG/PNG/WebP, type detected from magic bytes (not the client-declared MIME). Stored as `<uuid>.<ext>`. **The DB stores only the key** (`products.imagen_url` / `category.image` / `offer.image`); services convert it to an absolute URL (`${APP_URL}/api/images/<key>`, needed by the mobile app) with `toPublicImageUrl` before responding, so changing the domain never breaks images. Values that are already absolute URLs (legacy data) are returned unchanged and never deleted from disk. On update/delete the old file is removed best-effort (`removeImageQuietly`); if a DB write fails, the newly uploaded file is removed. Another backend (e.g. S3-compatible) would implement `server/storage/types.ts#ImageStorage`. Legacy image files are **not migrated yet**: the dashboard shows `public/fallback.webp` for missing ones; when migrating, rewrite `products.imagen_url` / `offer.image`. `next/image` only allows the remote URLs in `next.config.ts` `images.remotePatterns` (`${APP_URL}/api/images/**`).

## Auth and roles

- Dashboard users live in `admin_user`; passwords stored as `scrypt$N$r$p$salt$hash`; login returns the same message for unknown email / wrong password / disabled user. Tokens: HS256, issuer `mibauu`, audience `mibauu-admin`, expiry `JWT_EXPIRES_IN`, claim `ver` = `admin_user.token_version`.
- **Sessions are checked against the DB on every request** (`server/auth/session.ts#resolveSession`): the user must exist, be enabled and have the same `token_version` as the token. Disabling or deleting a user, or changing its password (bumps `token_version`), revokes its sessions immediately. `ctx.user` is a `CurrentUser` (`id`, `email`, `name`, `role`).
- **Roles**: `admin` (created/promoted only with `yarn admin:create`) can do everything, including user management; `staff` (created from the dashboard) can do everything else. Admin-only routes use `handleAdmin()` (403 `Only administrators can do this`). User rules (`users.service.ts`): new users are always `staff` (a client-sent role is ignored); admin accounts cannot be disabled or deleted and only their owner can edit them; nobody can disable or delete their own account; emails are unique (409 `Email is already in use`). There are **no customer accounts** (the app is guest-only).

## Orders

`orders.service.ts`, everything in one transaction with the products locked `FOR UPDATE` in id order:

- Creating an order subtracts the stock of all its products; if any product is missing/disabled (400 `Product id: n is not available`) or short on stock (409 `Not enough stock for "<name>" (available: n)`), nothing is created. Repeated products are merged into one line. Each item copies the product name, `original_price` and `unit_price` (promotion discount applied, same rule as `finalPrice()`), so later product edits/deletions do not change past orders. There is **no shipping charge**: `total` is the sum of the items, and it is what Wompi charges.
- Statuses: `awaiting_payment` → `pending` (paid) → `confirmed` → `shipped` → `delivered`, plus `cancelled`. A new order is `awaiting_payment` and only the payments module moves it out (staff get 400 `The order is awaiting payment and cannot change`; nobody can set `awaiting_payment` by hand). Paid statuses can move freely, `delivered` and `cancelled` are final (400), and cancelling gives the stock back. Orders are never deleted. Staff users can manage orders.
- Ownership: `POST /api/mobile/orders` returns a random `access_token` once; only its SHA-256 is stored (`orders.access_token_hash`, never selected in responses). `/api/mobile/orders/:id[/…]` require it in `X-Order-Token` and answer 404 otherwise. The app can read its orders and cancel **unpaid** ones; paid orders are cancelled by staff, who refund from Wompi.

## Feedback

`feedback.service.ts`: NPS survey answers from the app. The survey (questions, option ids, `survey_id` + `survey_version`) is defined **in the app** (`src/feedback/feedbackSurvey/`); the server validates the shape and stores what it receives. A device can answer the same `survey_id` **once every 24 hours** (`FEEDBACK_COOLDOWN_HOURS`): otherwise 429 `Feedback for this survey was already sent in the last 24 hours`. The check runs in a transaction behind a `pg_advisory_xact_lock` per device + survey. No personal data (only `device_id`). `status` (`new` → `reviewed` → `resolved`, any order) is only for staff follow-up; answers are never edited or deleted.

## Pets

`pets.service.ts`: the customer's pets, owned by the **device** (`device_id`) while there are no customer accounts: every mobile request carries it (body on POST/PUT, `?device_id=` on GET/DELETE) and PUT/DELETE only touch a pet of that device; another device's id answers 404 (`Pet not found`), so ids are not revealed. Fields: `name` (≤ 50), `species` (`dog`|`cat`|`other`), `breed` (≤ 60, `''` = unknown), `age_years` (0–40, `null` = unknown, `0` = less than a year); PUT replaces every field. At most **20 pets per device** (409 `A device can have at most 20 pets`, behind a `pg_advisory_xact_lock` per device). No photos yet. **When customer login exists**: add the customer reference to `pet`, move the device's pets to the account on first login and authorize by the session instead of `device_id`.

## Email and contact form

- `server/modules/email/email.service.ts#sendEmail({ to, subject, html, text, replyTo?, idempotencyKey? })` sends through **Resend's HTTP API** (plain `fetch`, no SDK), always from `EMAIL_FROM` (`contacto@mibauu.com`; the domain is verified in mibauu's own Resend account, DNS in Cloudflare; `contacto@` receives mail through Cloudflare Email Routing). It is **internal**: the server decides every recipient, from trusted data. Never add a public endpoint that takes a recipient (it would let anyone send spam as mibauu and ruin the domain's reputation). Escape user text with `escapeHtml` in HTML bodies. `isEmailConfigured()` is false without `RESEND_API_KEY`.
- `contact.service.ts` (`POST /api/mobile/contact`): 503 if email is not configured (nothing stored); then, in a transaction behind a `pg_advisory_xact_lock` per device, at most **3 messages per device every 24 hours** (`CONTACT_LIMIT_PER_DEVICE`, `CONTACT_WINDOW_HOURS`; 429), counting only rows not `failed`; the row is stored as `pending` and emailed to `CONTACT_EMAIL_TO` with `reply_to` = the customer, subject on one line, HTML escaped and `Idempotency-Key: contact-message/<id>`. Result: `sent` + Resend's `email_id`, or `failed` + 502 (does not count towards the limit, so the customer can retry). The email body is Spanish (staff read it).
- Abuse: the endpoint is public, so the fixed recipient is the main protection (the worst case is junk in our own inbox). `device_id` can be faked; an IP limit, a global daily cap and a Cloudflare rate-limiting rule were discussed and left out for now (decided 2026-12-02). Resend's free plan: 100 emails/day, 3,000/month.
- No dashboard screen yet: messages are read in the inbox (and in `contact_message`).

## Metrics

`metrics.service.ts`: a range is N calendar buckets ending with the current one, in `America/Bogota` (`STORE_TIME_ZONE`): `7d` = 7 days, `30d` = 30 days, `90d` = 13 weeks (Monday start), `12m` = 12 months; the previous period is the N buckets before it. Sales (revenue, orders, units, average ticket, series, top products) only count orders that are **paid and not cancelled** (not `awaiting_payment` nor `cancelled`), by `created_at`; `cancelled` and `statuses` (which includes `awaiting_payment`) count all the orders created in the period. Top products group by `product_id` (deleted products by name) and use the name of the latest purchase.

## Data rules the app depends on

Only `enable` records reach `/api/mobile/*`; products also need `stock > 0`; `disccount` is a percentage (0–100) applied only when `promotion` is true; the app banner shows every active offer, in id order, as an auto-advancing slider.
