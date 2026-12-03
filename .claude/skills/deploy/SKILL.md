---
name: deploy
description: Commit, push to main and report on the production deploy of mibauu-web (https://mibauu.com). Use whenever the user asks for a deploy, a push, "sube los cambios", "despliega", "haz push" or similar. Handles the full flow - checks, typecheck/lint/tests, pending DB migrations, commit, push, watching the GitHub Actions run, verifying production and writing a deploy report.
---

# Deploy

The user asking for a deploy or a push through this skill IS the explicit permission to push to `main` (which deploys to production through `.github/workflows/deploy.yml`). Do not ask again for that, but do stop and ask if any check below fails.

Talk to the user in Spanish. Commit messages are in English (project rule in `CLAUDE.md`).

## 1. Pre-flight

Run from the repo root:

```bash
git status --short
git branch --show-current
git fetch origin
git log --oneline -1 origin/main
```

- Nothing to commit and nothing ahead of `origin/main` → tell the user there is nothing to deploy and stop.
- Look at every changed file (`git diff --stat`, plus `git status --short` for untracked). Read the diff of anything you did not change yourself in this session, so the report can describe it.
- Never commit secrets: `.env*` (except `.env.example`), credentials, tokens, private keys, the VPS IP, the SSH user or passwords. The repo is **public**. If one shows up, stop and ask.
- `origin/main` must be an ancestor of `HEAD` (`git merge-base --is-ancestor origin/main HEAD`). If it is not, stop and explain; never force-push unless the user explicitly asks for it.

## 2. Database migrations

The workflow applies pending `db/migrations/*.sql` on the VPS itself (step "Migrate database": backup, then `scripts/migrate.mjs`, before the new code is uploaded; see `docs/claude/database.md`). If the changes touch `db/migrations/` or `db/init/001_schema.sql`:

- A `001_schema.sql` change must come with a new idempotent migration (own `BEGIN`/`COMMIT`); if it has none, write it first. **Never edit a migration that was already pushed**: the runner refuses a changed checksum and the deploy fails.
- The migration must work with the code that is still running (add first, remove in a later deploy). If it drops or rewrites data, stop and confirm with the user before pushing.
- Locally: `yarn db:migrate` (and `yarn test:api`, which rebuilds the test schema from `001_schema.sql`).
- In the report, list the migrations the run applied (they appear in the "Migrate database" step log).

## 3. Local checks

Always:

```bash
yarn typecheck
yarn lint
```

If anything under `app/api/`, `server/`, `db/` or `tests/` changed, also run the API tests (need `docker compose up -d`; if Postgres is not running, start it or ask):

```bash
yarn test:api
```

Do not run `yarn build` locally: it writes to `.next`, which the user's `yarn dev` may be using. The workflow builds on GitHub, and if that fails nothing is deployed.

If any check fails, stop, show the error and do not commit.

## 4. Commit

- Use the message the user gave. If they gave none, write a short English message describing the change and use it (no need to ask).
- `git add -A`, then commit. End the message with the attribution line from the system reminder, if there is one.

## 5. Push

```bash
git push origin HEAD:main
```

If the current branch is not `main`, also push it to keep it in sync: `git push origin HEAD`.

## 6. Watch the deploy

If `gh` is not on PATH, use `"/c/Program Files/GitHub CLI/gh.exe"`.

```bash
gh run list --workflow deploy.yml --branch main --limit 3 --json databaseId,headSha,status,conclusion,createdAt
```

- Keep only the run whose `headSha` is the commit just pushed. It can take a few seconds to appear; re-check rather than assume.
- Expected: one `Deploy` run. **Markdown-only changes do not deploy** (`paths-ignore: '**.md'`): then no run is expected; say so in the report.
- Wait for it: `gh run watch <id> --exit-status --interval 15` (it takes ~1.5 min; run it in the background if needed).
- On failure: `gh run view <id> --log-failed`, and quote the relevant lines in the report. Common causes: build/typecheck/lint error (nothing was deployed), SSH `Permission denied` (the `deploy` user's `authorized_keys` or the `VPS_SSH_KEY` secret), a failed migration (`[migrate] failed: …`; nothing was uploaded, the database is as before that file; the pre-migration backup is in `/opt/mibauu/backups`), `sudo: a password is required` (the sudoers rule for the migration is missing), or the restart check failing (the log includes `journalctl -u mibauu-web`). A failed run leaves production on the previous version unless the failure happened after the upload step.

## 7. Verify production

Use PowerShell (Git Bash's `curl -w` fails in this environment):

```powershell
(Invoke-WebRequest -UseBasicParsing https://mibauu.com/login).StatusCode
$c = Invoke-RestMethod https://mibauu.com/api/mobile/categories; $c.data.Count
(Invoke-WebRequest -UseBasicParsing $c.data[0].image).StatusCode
```

Expected: `200`, a category count, `200` (images still served). Add a check for any endpoint the change touched.

## 8. Report

Finish with a report in Spanish, in chat, shaped like this:

```markdown
## Informe de deploy · <fecha y hora>

**Commit:** `<sha corto>` — <mensaje>
**Rama:** <rama local> → `main`

### Cambios
- <resumen por área: dashboard / API / base de datos / config>

### Checks locales
| Check | Resultado |
|---|---|
| typecheck | |
| lint | |
| test:api | <resultado, o "no aplica"> |

### Workflow
| Workflow | Resultado | Duración | Link |
|---|---|---|---|

### Producción
| Comprobación | Resultado |
|---|---|

### Notas
- <migraciones aplicadas, cambios que afectan a la app móvil (contrato de la API, rutas legacy), variables de entorno nuevas en el environment `production` de GitHub, pasos manuales, o "Sin incidencias">
```

- State outcomes plainly: if the workflow failed, the report says it failed and why; if something was skipped, say so.
- Include the run URL (`gh run view <id> --json url`).
- The workflow writes `/opt/mibauu/.env` from the GitHub environment `production`. A change that needs a new environment variable must have it set there (`gh secret set NAME --env production`, or `gh variable set` for non-secret config) **before** pushing; a new secret also needs its `SECRET_NAME: ${{ secrets.NAME }}` line in the workflow's "Write .env" step; check with `gh secret list --env production` / `gh variable list --env production` (names only) and call it out.
