# mibauu-web

Admin dashboard **and backend API** for **mibauu**, a pet products store. It manages orders placed from the mobile app, products, categories, offers, dashboard users, and the consents registered by the mobile app.

- Production: **https://mibauu.com** (dashboard at `/login`, API under `/api`)
- The mobile app (`mibauu-mobile`, Expo) consumes the public `/api/mobile/*` endpoints.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · TanStack Query · Formik + Yup · PostgreSQL (`pg`, raw SQL) · zod · jose (JWT) · Vitest.

Images are stored on the server disk and served by the app (`/api/images/<key>`).

## Local development

Requirements: Node.js 22+, yarn 1, Docker (for Postgres).

```bash
cp .env.example .env.local        # then set JWT_SECRET (≥ 32 chars, see the comment in the file)
yarn install
docker compose up -d              # Postgres 17 with the schema and sample data (db/init)
yarn admin:create admin@mibauu.com 'your-password'
yarn dev                          # http://localhost:3000
```

### Commands

| Command | What it does |
|---|---|
| `yarn dev` | dev server (Turbopack) |
| `yarn build` / `yarn start` | production build / server |
| `yarn lint` / `yarn typecheck` | ESLint / TypeScript |
| `yarn test:api` | API integration tests (own DB `mibauu_test` and server on port 3100; needs Docker Postgres) |
| `yarn admin:create <email> <password>` | create an admin, or reset an account's password and make it an enabled admin |
| `yarn snapshot:save` / `yarn snapshot:restore` | save / restore the local DB + uploaded images (`../mibauu-backup`) |

### Database changes

`db/init/001_schema.sql` is the source of truth and only runs on an empty volume (`docker compose down -v && docker compose up -d` rebuilds it). For existing databases, add an idempotent script to `db/migrations/` (dated name) and apply it:

```bash
docker compose exec -T db psql -U mibauu -d mibauu < db/migrations/<file>.sql
```

The same script must be applied in production (see below).

## Production

Self-managed Ubuntu VPS, shared with another site (it has its own Caddy block and uses port 3000: do not touch either).

| Piece | Where |
|---|---|
| DNS | Cloudflare (`mibauu.com`, `www` redirects to the apex). SSL mode **Full (strict)** when proxied |
| Reverse proxy + HTTPS | Caddy (system service), block `mibauu.com` in `/etc/caddy/Caddyfile` → `reverse_proxy 127.0.0.1:3001` |
| App | systemd service `mibauu-web` (user `mibauu`), `next start -H 127.0.0.1 -p 3001` |
| Code | `/opt/mibauu/app` (replaced on every deploy) |
| Images | `/opt/mibauu/uploads` (`UPLOADS_DIR`, outside the app folder so deploys never touch it) |
| Environment | `/opt/mibauu/.env` (root/mibauu only, `chmod 600`), written by every deploy from the GitHub environment `production` (variables + secrets): `DATABASE_URL`, `JWT_SECRET`, `APP_URL=https://mibauu.com`, `UPLOADS_DIR`, `NODE_ENV=production`, Wompi and Resend keys… Do not edit it on the server; the previous one is kept as `.env.prev` |
| Database | PostgreSQL 18 (system service, listens on localhost only), database/role `mibauu`, ICU `es` collation. The connection string lives only in the GitHub secret `DATABASE_URL` (and so in `/opt/mibauu/.env`); for an admin shell use `sudo -u postgres psql -d mibauu` |
| Backups | `/usr/local/bin/mibauu-backup` (cron `/etc/cron.d/mibauu-backup`, daily 03:30): `pg_dump -Fc` + images tarball in `/var/backups/mibauu`, kept 14 days. Copy them off the server regularly |

PostgreSQL, Caddy and `mibauu-web` are enabled services: they start again after a reboot, and the app restarts on failure.

### Deploying an update

**Automatic**: every push to `main` (production) or `develop` (dev environment at https://dev.mibauu.com, see `docs/claude/production.md`), except Markdown-only changes, runs `.github/workflows/deploy.yml`, also runnable by hand from the Actions tab. It builds on GitHub with `APP_URL=https://mibauu.com`, runs typecheck and lint, rsyncs the repo + `.next` + `node_modules` to `/opt/mibauu/app` (as `mibauu:mibauu`, via `sudo rsync`), restarts `mibauu-web` and waits for `/login` to answer 200. Before that it writes `/opt/mibauu/.env` from the GitHub environment `production` (`scripts/build-env-file.mjs`). `/opt/mibauu/uploads` is never touched.

It needs the repository secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (private key) and `VPS_KNOWN_HOSTS`, the app's variables and secrets in the GitHub environment `production`; and on the VPS, that `VPS_USER` can run `sudo rsync` and `sudo systemctl restart mibauu-web` without a password (root, or a sudoers rule). The repo is public: never write those values in it.

**Database migrations are automatic**: the deploy workflow applies the pending `db/migrations` scripts (after a database backup) before replacing the code, and a failed migration stops the deploy. To run them by hand (e.g. in the manual fallback below, once the new `db/migrations` and `scripts/` are in `/opt/mibauu/app`), as root:

```bash
sudo -u mibauu /usr/bin/bash /opt/mibauu/app/scripts/migrate-production.sh
```

Run them as `mibauu`, not as `postgres`: objects created by `postgres` would not belong to the app's role.

**Manual fallback** (e.g. GitHub Actions unavailable), on the VPS as root once the new code is in `/opt/mibauu/app`. `APP_URL` must be set at build time (read by `next.config.ts`), hence the sourced `.env`:

```bash
cd /opt/mibauu/app && chown -R mibauu:mibauu .
sudo -u mibauu -H bash -c 'set -a; . /opt/mibauu/.env; set +a; NODE_ENV=development yarn install --frozen-lockfile && yarn build'
systemctl restart mibauu-web
```

Useful:

```bash
journalctl -u mibauu-web -n 50 --no-pager            # app logs
systemctl status mibauu-web postgresql caddy
/usr/local/bin/mibauu-backup                          # manual backup
```

Change the production admin password (prompted, not stored in the shell history):

```bash
read -rsp "New admin password: " PW; echo
cd /opt/mibauu/app && sudo -u mibauu -H env PW="$PW" bash -c 'set -a; . /opt/mibauu/.env; set +a; yarn -s admin:create admin@mibauu.com "$PW"'
unset PW
```

More context for contributors (conventions, API contract, data model): see [`CLAUDE.md`](CLAUDE.md) and the topic docs in [`docs/claude/`](docs/claude/).
