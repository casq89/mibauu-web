# Environment variables and production (VPS)

Read before touching env variables, `next.config.ts`, the deploy workflow, or preparing commands for the server.

## Environment variables

`.env.local` (gitignored, used by `yarn dev`); template in `.env.example`. In production they live in `/opt/mibauu/.env`.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `JWT_SECRET` | ≥ 32 chars, signs admin tokens |
| `JWT_EXPIRES_IN` | token lifetime (default `8h`) |
| `APP_URL` | public base URL: absolute image URLs and Wompi's `redirect-url`. Also read **at build time** by `next.config.ts` (`images.remotePatterns`), so it must be set when running `yarn build` |
| `UPLOADS_DIR` | local image storage directory (default `./storage/uploads`, gitignored) |
| `WOMPI_ENV` | `test` (Wompi sandbox, default) or `prod`: which key set new payments use. Switch = edit + `systemctl restart mibauu-web` (see `payments.md`) |
| `PUB_TEST_KEY`, `PRV_TEST_KEY`, `INTEGRITY_TEST_KEY`, `EVENTS_TEST_KEY` | Wompi **sandbox** public key, private key, integrity secret and events secret (Wompi dashboard › Desarrolladores). Names chosen by the user |
| `PUB_PROD_KEY`, `PRV_PROD_KEY`, `INTEGRITY_PROD_KEY`, `EVENTS_PROD_KEY` | the same four for **production**. Each key must carry its environment's prefix (`pub_prod_`, `prv_prod_`, `prod_integrity_`, `prod_events_`; `…_test_` for sandbox) or payments answer 503 |
| `WOMPI_API_URL`, `WOMPI_CHECKOUT_URL` | optional overrides (tests; default sandbox/production API from the key, `https://checkout.wompi.co/p/`) |
| `PAYMENT_TTL_MINUTES`, `PAYMENT_SWEEP_INTERVAL_SECONDS` | how long an unpaid order holds its stock (30) and how often expiry is checked (60) |
| `PAYMENT_REDIRECT_BASE_URL` | optional public http(s) URL of this server for Wompi's `redirect-url` when `APP_URL` is local (a tunnel); see `payments.md` |
| `MOBILE_PAYMENT_RETURN_URL` | the app's deep link after the checkout (default `mibauu://checkout/result`) |
| `RESEND_API_KEY` | Resend API key (mibauu's own Resend account, **Sending access** limited to `mibauu.com`). Without it `POST /api/mobile/contact` answers 503 |
| `EMAIL_FROM`, `CONTACT_EMAIL_TO` | sender of every email (default `mibauu <contacto@mibauu.com>`) and inbox of the app's contact form (default `contacto@mibauu.com`) |
| `RESEND_API_URL` | optional override (tests) |
| `POSTGRES_USER/PASSWORD/DB/PORT` | Docker Compose DB settings (have defaults) |

## Production (VPS)

Live at **https://mibauu.com** since 2026-11-28. **The user runs the server commands themselves**; Claude prepares the commands/scripts and reviews the output. Step-by-step operator instructions are in `README.md` ("Production").

- **Shared server**: Ubuntu 26.04, 1 vCPU, ~1.6 GB RAM (+1 GB swap, +2 GB `/swapfile-mibauu` added because `next build` needs it). Another unrelated site runs on the same VPS: its own block in `/etc/caddy/Caddyfile`, a Node backend on `127.0.0.1:3000` (`backend.service`) and the system Node (`/usr/bin/node`, v26). **Never modify that block, that port or the system Node**; mibauu uses port **3001**. No Docker on the server (decided: not needed).
- **DNS**: Cloudflare. `A @` → VPS IP, `CNAME www` → apex (Caddy redirects `www` to the apex). Caddy gets the certificates itself; with the Cloudflare proxy on, SSL mode must be **Full (strict)** (Flexible causes a redirect loop).
- **Caddy** (system service): `mibauu.com { encode zstd gzip; reverse_proxy 127.0.0.1:3001 }`. Always `caddy validate` before `systemctl reload caddy` (reload does not drop the other site).
- **App**: systemd `mibauu-web.service`, user `mibauu` (system user, home `/opt/mibauu`), `EnvironmentFile=/opt/mibauu/.env`, `ExecStart=/opt/mibauu/app/node_modules/.bin/next start -H 127.0.0.1 -p 3001`, `Restart=on-failure`, enabled at boot, `After=postgresql.service`. yarn 1 is installed in `/usr/local/bin` (it must be on `sudo`'s PATH). Build/install run as `mibauu` with the `.env` sourced.
- **Folders**: `/opt/mibauu/app` (code, replaced on deploy), `/opt/mibauu/uploads` (`UPLOADS_DIR`, persistent, never inside the app folder), `/opt/mibauu/.env` (`chmod 600`).
- **Database**: native PostgreSQL **18** (dev uses 17 in Docker; dumps from 17 restore fine), localhost only. Role and database `mibauu`, created with `TEMPLATE template0 LOCALE_PROVIDER icu ICU_LOCALE 'es'` to match dev ordering. Connection string in `/root/mibauu-db.env`. The initial data is the dev snapshot (`yarn snapshot:save`), restored with `psql --single-transaction`; the admin password was changed afterwards. Schema changes: apply the `db/migrations/` scripts there too.
- **Backups** (set up 2026-12-02, first run checked): `/usr/local/bin/mibauu-backup` (root, `chmod 750`) run daily by `/etc/cron.d/mibauu-backup`, log in `/var/log/mibauu-backup.log`. The server clock is **UTC**: `30 8 * * *` is 03:30 in Colombia (`30 3` would be 22:30 there; check which one is set). It loads `/opt/mibauu/.env`, writes `daily_db_<date>_<time>.dump` (`pg_dump -Fc`) and `daily_uploads_<date>_<time>.tar.gz` to `/var/backups/mibauu` (mode 600, via `.part` files so a failed run never leaves a half file) and deletes `daily_*` files older than 14 days; manual ones (`db_pre-*`, `uploads_pre-*`) are kept. Each deploy with pending migrations also dumps the database to `/opt/mibauu/backups` (newest 10, database only). Restore: `pg_restore --clean --if-exists -d "$DATABASE_URL" <dump>` and untar into `/opt/mibauu`. Pending: an off-server copy (everything is on the same VPS).
- **Migrations** run in the deploy workflow ("Migrate database", before the upload): it rsyncs `db/migrations/` + `scripts/migrate.mjs` + `scripts/migrate-production.sh` into `/opt/mibauu/app` and runs `sudo -u mibauu /usr/bin/bash /opt/mibauu/app/scripts/migrate-production.sh` (loads `/opt/mibauu/.env`, backup to `/opt/mibauu/backups`, then `migrate.mjs` with the `pg` already in `/opt/mibauu/app/node_modules`). A failed migration stops the deploy before the code is replaced. The `mibauu` role owns the database, the `public` schema objects and can create tables (checked 2026-12-01). One-time server setup (as root): `install -d -o mibauu -g mibauu -m 700 /opt/mibauu/backups` and the sudoers file `/etc/sudoers.d/mibauu-migrate` (mode 440, checked with `visudo -cf`) with `deploy ALL=(mibauu) NOPASSWD: /usr/bin/bash /opt/mibauu/app/scripts/migrate-production.sh`.
- **Deploys**: use the `deploy` skill when the user asks to deploy/push. GitHub Actions `.github/workflows/deploy.yml`: on push to `main` (not for Markdown-only changes) or by hand, it builds on GitHub (`APP_URL=https://mibauu.com`), runs typecheck + lint, rsyncs the repo with `.next` and `node_modules` to `/opt/mibauu/app` (`--rsync-path='sudo rsync' --chown=mibauu:mibauu`, `--delete`, excluding `.git`, `.github`, `/storage`, `/.next/cache`, `.env*`) and restarts `mibauu-web`, failing if `/login` does not answer 200. Secrets in the GitHub environment `production`: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` (the repo is **public**: never write the IP, the SSH user or keys in it). `VPS_USER` is `deploy`, with passwordless `sudo rsync`, `sudo systemctl restart mibauu-web`, `sudo journalctl -u mibauu-web …` (`/etc/sudoers.d/mibauu-deploy`) and the migration script as `mibauu` (`/etc/sudoers.d/mibauu-migrate`; `/etc/sudoers.d/deploy-backend` belongs to the other site). Migrations are applied by the workflow (see above). If a hand-made tarball is ever needed, anchor the tar excludes to the root (`--exclude=./storage`): an unanchored `storage` also dropped `server/storage` and broke the build.
