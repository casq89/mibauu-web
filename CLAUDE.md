# CLAUDE.md

Guidance for Claude Code in this repository. Topic details live in `docs/claude/` (index at the end): **read the matching file before working on that area.**

## Language rule

**All documentation, code, identifiers, comments, commit messages and file names are in English**, including these docs (the user may talk in Spanish; that does not change this rule). End-user-facing UI copy (labels, toasts, error messages shown in the dashboard or the app) stays in Spanish.

## What this project is

**mibauu** is a pet products store made of **one product split in two repos**. Treat them as a single project: a change to the API contract is a change to the app too.

| Repo | GitHub | Role |
|---|---|---|
| `mibauu-web` (this one) | `casq89/mibauu-web` (**public**) | Admin dashboard + backend API (Next.js), live at https://mibauu.com, plus the public landing at `/` |
| `mibauu-mobile-v2` (`../mibauu-mobile-v2`) | `Afdz1020/mibauu-mobile-v2` | Customer app (Expo, iOS + Android, guest mode). Uses only `/api/mobile/*` and the Wompi webhook flow |

- Staff manage products, categories, offers, orders (paid with Wompi from the app), dashboard users and metrics, and read consents, NPS answers and pets. Everything the customer sees comes from data edited here.
- **This repo owns the contract** (`docs/claude/api.md`). When a `/api/mobile/*` endpoint, response shape or status code changes, also check the app's `src/api/` and its mock routes (`src/api/mock/routes/routes.ts`) and update the docs of both repos. **Ask the user before editing the other repo.** Changing an `{ error }` message is safe; changing a status code is not.
- Work **step by step, guided by the user**: no changes beyond what each step asks.

## Stack and commands

Next.js 15.4 (App Router) + React 19 + strict TypeScript; Tailwind v4, React Query v5, Axios, Formik + Yup; backend with `pg` (raw SQL), zod v4, jose (JWT), `server-only`; Vitest integration tests; **yarn**. Import alias `@/*` → repo root.

```bash
docker compose up -d            # Postgres (required by the API and the tests)
yarn dev                        # next dev --turbopack (uses .env.local)
yarn typecheck && yarn lint     # before finishing any change
yarn test:api                   # API integration tests (own server on :3100, fake Wompi on :3101)
yarn admin:create <email> <pw>  # create/promote an admin
yarn snapshot:save | snapshot:restore   # local DB + images to ../mibauu-backup
```

## Structure

```
app/api/            route handlers (thin: parse -> service -> respond); app/api/mobile/* = public app API
app/dashboard/      'use client' admin UI; _components/ = private UI pieces
app/page.tsx        public landing (app/_landing/, app/landing.css)
server/             backend only: config/env.ts, db/, http/, auth/, storage/, modules/<resource>/
components/ hooks/ services/ stores/ types/ utils/ constants/ theme/   dashboard frontend
db/init/ db/migrations/   schema source of truth + idempotent dated migrations
tests/api/          Vitest integration tests + global setup
```

## Rules that always apply

- **Layers**: handler → service → repository. Wrap handlers in `handle()` / `handleAuthed()` / `handleAdmin()`, throw `HttpError` helpers, validate with zod `validate()`, parameterized SQL only, `withTransaction` for multi-statement work, server modules import `server-only`.
- **Responses**: `{ data }` / `{ error }`; single-record endpoints return **arrays**. Legacy typos `disccount` and `imagen_url` stay.
- **Money**: prices and totals are computed here, never trusted from the app; a payment's result comes **only from Wompi** (signed webhook or Wompi's API).
- **Schema change** = edit `db/init/001_schema.sql` **and** add a new idempotent `db/migrations/<date>_<name>.sql` (own `BEGIN`/`COMMIT`, compatible with the running code). The deploy workflow applies it after a backup (`scripts/migrate.mjs`); locally `yarn db:migrate`. **Never edit a migration once pushed.**
- **Every new endpoint gets tests** in `tests/api/` (happy path, validation, auth, not-found).
- **Dashboard colors** are theme tokens (light + dark), never hardcoded; server data only in React Query.
- **Production safety**: the user runs server commands; never touch the other site on the VPS (its Caddy block, port 3000, system Node); the repo is public, so never write IPs, users or keys in it.
- Commit or push only when the user asks (`deploy` skill).

## Docs index (`docs/claude/`)

| File | Read when working on |
|---|---|
| [api.md](docs/claude/api.md) | any route, response shape or status code; the SSE order stream |
| [backend.md](docs/claude/backend.md) | `server/` conventions, images, auth/roles, orders, feedback, pets, metrics |
| [payments.md](docs/claude/payments.md) | Wompi: checkout links, webhook, attempts, expiry sweeper, refunds, keys |
| [frontend.md](docs/claude/frontend.md) | dashboard screens, services, forms, theme, landing page |
| [database.md](docs/claude/database.md) | schema, data model, migrations, local Postgres |
| [testing.md](docs/claude/testing.md) | API tests, test users, fake Wompi |
| [production.md](docs/claude/production.md) | env variables, VPS, Caddy, deploys, backups |
| [mobile-integration.md](docs/claude/mobile-integration.md) | app integration status, pending app work, migration history, force-push note |

When something in an area changes, update its file (not this one, unless a rule above changes).
