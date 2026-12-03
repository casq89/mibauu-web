# Testing

Read before writing or running API tests.

`yarn test:api` runs HTTP integration tests (`tests/api/*.test.ts`, Vitest) against a real server and database:

- `tests/api/global-setup.ts` creates the **`mibauu_test`** database if missing, rebuilds its schema, creates the test users, and starts its own `next dev` on port **3100** with `NEXT_DIST_DIR=.next-test` (so it can run next to your own `yarn dev`) and `UPLOADS_DIR=./storage/test-uploads`. Files run one at a time (shared DB and server).
- Requires `docker compose up -d`. Override with `TEST_DATABASE_URL`, or set `API_BASE_URL` to run against an already-running server.
- The test schema is **rebuilt from `001_schema.sql` on every run** (`DROP SCHEMA public CASCADE`), so schema changes need no manual step there. Test users: `ADMIN` (admin), `STAFF` (staff), `DISABLED_ADMIN` (disabled); `login(credentials)` from `helpers.ts` gets a token for a specific user. `dbQuery` (`db.ts`) reads or tweaks the test DB directly.
- Every new endpoint needs tests: happy path, validation errors, auth (`expectUnauthorized`), not-found.
- **Wompi is faked**: the global setup starts `tests/api/fake-wompi.ts` on port **3101** (transactions API; tests register transactions with `registerTransaction`) and gives the test server fake keys (`FAKE_WOMPI` in `fixtures.ts`), `WOMPI_API_URL` pointing there and a 1-second sweeper. `helpers.ts` signs webhook events like Wompi (`sendWompiEvent`, `transactionFor`) and `payOrder(order)` approves a placed order, which staff-status tests need first (new orders are `awaiting_payment`). Expiry tests move `payment.expires_at` into the past with `dbQuery`. Tests: `tests/api/payments.test.ts`.
- **Resend is faked** too: `tests/api/fake-resend.ts` on port **3102** (`RESEND_API_URL`, fake key and addresses in `FAKE_RESEND`), so tests never send real email. `GET /__test/emails` lists what it received (with headers, e.g. `idempotency-key`) and `POST /__test/fail` `{ fail: true }` makes it answer 500. The 503 without `RESEND_API_KEY` is not covered (the test server always has the key). Tests: `tests/api/contact.test.ts`.
- **Firebase is faked** too: the global setup makes an RSA key pair per run, serves its public half from `tests/api/fake-firebase.ts` on port **3103** (`FIREBASE_JWKS_URL`, project `mibauu-test` in `FAKE_FIREBASE`) and provides the private key, so `firebaseToken({ uid, email?, name?, expiresIn?, projectId?, signWith? })` in `helpers.ts` signs customer tokens like Google does (anonymous without `email`). Tests: `tests/api/customers.test.ts`. `dbQuery` is a plain `pg` client: BIGINT columns come back as strings.
- Some test files use CRLF line endings: prefer the Edit tool over string replacement scripts there.
- Also run `yarn typecheck` and `yarn lint` before finishing.
