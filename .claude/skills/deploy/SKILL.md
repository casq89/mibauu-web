---
name: deploy
description: Commit, push and report on a deploy of mibauu-web. By default pushes to `develop` (dev environment, https://dev.mibauu.com); to production (https://mibauu.com) only when the user says production, through a pull request develop -> main (main is protected), only with code already on `develop`. Use whenever the user asks for a deploy, a push, "sube los cambios", "despliega", "haz push", "pásalo a producción" or similar. Handles the full flow - checks, typecheck/lint/tests, pending DB migrations, commit, push, watching the GitHub Actions run, verifying the target and writing a deploy report.
---

# Deploy

Two targets, picked by branch (`.github/workflows/deploy.yml`, details in `docs/claude/production.md`):

| Target | Branch | GitHub environment | URL |
|---|---|---|---|
| **Dev** (default) | `develop` | `development` | https://dev.mibauu.com (pages behind Caddy basic auth, `/api/*` open) |
| **Prod** | `main` | `production` | https://mibauu.com |

Pick the mode from the user's words:

- **Dev mode**: "despliega", "sube los cambios", "haz push", "deploy"… with no mention of production. Commits the local changes and pushes them to `develop`.
- **Prod mode**: only when the user explicitly says production or main ("despliega a producción", "pásalo a main", "sube a prod"). Promotes what is **already on `develop`** to `main`; it never commits new local changes straight to `main`.
- If the words are ambiguous ("súbelo todo", "despliega en los dos"), ask which one.

The user's request IS the explicit permission to push to `develop` (dev mode) or to open and merge the pull request into `main` (prod mode). Do not ask again for that, but do stop and ask if any check below fails.

Talk to the user in Spanish. Commit messages are in English (project rule in `CLAUDE.md`). If `gh` is not on PATH, use `"/c/Program Files/GitHub CLI/gh.exe"`.

---

## Dev mode (push to `develop`)

### 1. Pre-flight

```bash
git status --short
git branch --show-current
git fetch origin
git log --oneline -1 origin/develop
```

- Nothing to commit and nothing ahead of `origin/develop` → tell the user there is nothing to deploy and stop.
- **Work on `develop`**. If the current branch is another one (e.g. `main`), switch with the changes: `git switch develop` (carries uncommitted changes; if it refuses because of conflicts, stop and ask). If local `develop` is behind `origin/develop`, `git pull --ff-only` (with uncommitted changes: `git stash`, pull, `git stash pop`; on a conflict, stop and ask).
- Look at every changed file (`git diff --stat`, plus `git status --short` for untracked). Read the diff of anything you did not change yourself in this session, so the report can describe it.
- Never commit secrets: `.env*` (except `.env.example`), credentials, tokens, private keys, the VPS IP, the SSH user, email addresses of people or passwords. The repo is **public**. If one shows up, stop and ask.
- `origin/develop` must be an ancestor of `HEAD` (`git merge-base --is-ancestor origin/develop HEAD`). If it is not, stop and explain; never force-push unless the user explicitly asks for it.

### 2. Database migrations

See "Database migrations" below.

### 3. Local checks

See "Local checks" below. If any check fails, stop, show the error and do not commit.

### 4. Commit

- Use the message the user gave. If they gave none, write a short English message describing the change and use it (no need to ask).
- `git add -A`, then commit. End the message with the attribution line from the system reminder, if there is one.

### 5. Push

```bash
git push origin develop
```

### 6. Watch the deploy

See "Watching the run" below, with `--branch develop`.

### 7. Verify dev

Use PowerShell (Git Bash's `curl -w` fails in this environment):

```powershell
try { (Invoke-WebRequest -UseBasicParsing https://dev.mibauu.com/login).StatusCode } catch { [int]$_.Exception.Response.StatusCode }
$c = Invoke-RestMethod https://dev.mibauu.com/api/mobile/categories; $c.data.Count
(Invoke-WebRequest -UseBasicParsing $c.data[0].image).StatusCode
```

Expected: `401` (Caddy's basic auth still guards the pages; a `200` means the auth is gone: say so), a category count, `200` (images still served). Add a check for any endpoint the change touched. The workflow already checked `/login` from inside the server.

End the report reminding the user that, once tested on dev, "despliega a producción" promotes it to `main`.

---

## Prod mode (promote `develop` to `main` through a pull request)

`main` is protected by the GitHub ruleset `protect-main` (set up 2026-12-04, no bypass, not even for admins): no direct pushes, no force-push, no deletion; changes enter only through a pull request merged with a **merge commit** (the only method allowed; 0 approvals required, so the user can merge alone). So `main` holds merge commits that `develop` does not have: that is expected.

### 1. Pre-flight

```bash
git status --short
git fetch origin
git log --oneline --no-merges origin/main..origin/develop
```

- **Uncommitted local changes** → they have not been on dev yet. Stop and tell the user: they go to `develop` first (dev mode), get tested, then to prod. Do not commit them to `main`.
- **Nothing in `origin/main..origin/develop`** → nothing to promote; stop.
- `git log --oneline --no-merges origin/develop..origin/main` must be empty: everything on `main` besides the PR merge commits came from `develop`. If it is not, stop and explain; never rewrite `main` unless the user explicitly asks (and the ruleset would have to be changed for that).
- An open PR `develop` → `main` may already exist (`gh pr list --base main --head develop`): reuse it instead of creating another.
- **Dev deploy of that exact commit succeeded**: `gh run list --workflow deploy.yml --branch develop --limit 5 --json headSha,status,conclusion,url`, and the run whose `headSha` is `origin/develop`'s must be `completed` / `success`. If it failed, is still running or does not exist (e.g. a Markdown-only commit on top: then check the newest non-Markdown commit's run), stop and say so.
- Read the commits and the diff being promoted (`git diff --stat origin/main origin/develop`, then the relevant files) so the report can describe them; it may include work by other people.
- **Environment variables**: if the promoted code reads a new env variable, it must exist in the GitHub environment `production` too (`gh variable list --env production`, `gh secret list --env production`: names only), and a new secret needs its `SECRET_NAME` line in the workflow's "Write .env" step. If one is missing, stop and ask the user to set it (secrets: the user types them with `gh secret set NAME --env production`, they never go through the chat).
- Database migrations in `origin/main..origin/develop` (`db/migrations/`): they already ran on dev. List them for the report; if one drops or rewrites data, confirm with the user before pushing.

No local checks are needed here: the same commit already passed them in dev mode and in the dev workflow. Do not run `yarn build`.

### 2. Pull request and merge

```bash
gh pr create --base main --head develop --title "Release <YYYY-MM-DD>: <short summary>" --body "<commits being promoted, migrations, env changes>"
gh pr merge <number> --merge
gh pr view <number> --json mergeCommit,url
```

End the PR body with the attribution line from the system reminder, if there is one. Never use `--admin` (there is no bypass anyway) and never try `git push origin …:main`: the ruleset rejects it. The merge is a push to `main`, which starts the production deploy. Then sync the local branches if they are clean: `git switch main && git pull --ff-only`, and back to `develop`.

### 3. Watch the deploy

See "Watching the run" below, with `--branch main`; the run's `headSha` is the PR's merge commit.

### 4. Verify production

```powershell
(Invoke-WebRequest -UseBasicParsing https://mibauu.com/login).StatusCode
$c = Invoke-RestMethod https://mibauu.com/api/mobile/categories; $c.data.Count
(Invoke-WebRequest -UseBasicParsing $c.data[0].image).StatusCode
```

Expected: `200`, a category count, `200`. Add a check for any endpoint the change touched.

---

## Shared steps

### Database migrations

The workflow applies pending `db/migrations/*.sql` on the VPS itself, for the target it deploys (step "Migrate database": backup, then `scripts/migrate.mjs`, before the new code is uploaded; see `docs/claude/database.md`). If the changes touch `db/migrations/` or `db/init/001_schema.sql`:

- A `001_schema.sql` change must come with a new idempotent migration (own `BEGIN`/`COMMIT`); if it has none, write it first. **Never edit a migration that was already pushed** (to either branch): the runner refuses a changed checksum and the deploy fails.
- The migration must work with the code that is still running (add first, remove in a later deploy). If it drops or rewrites data, stop and confirm with the user before pushing.
- Locally: `yarn db:migrate` (and `yarn test:api`, which rebuilds the test schema from `001_schema.sql`).
- In the report, list the migrations the run applied (they appear in the "Migrate database" step log).

### Local checks (dev mode)

Always:

```bash
yarn typecheck
yarn lint
```

If anything under `app/api/`, `server/`, `db/` or `tests/` changed, also run the API tests (need `docker compose up -d`; if Postgres is not running, start it or ask). The workflow does not run them:

```bash
yarn test:api
```

Do not run `yarn build` locally: it writes to `.next`, which the user's `yarn dev` may be using. The workflow builds on GitHub, and if that fails nothing is deployed.

A change that needs a new environment variable must have it set in the GitHub environment `development` **before** pushing (and later in `production`, before promoting); a new secret also needs its `SECRET_NAME: ${{ secrets.NAME }}` line in the workflow's "Write .env" step. Call it out in the report.

### Watching the run

```bash
gh run list --workflow deploy.yml --branch <develop|main> --limit 3 --json databaseId,headSha,status,conclusion,createdAt
```

- Keep only the run whose `headSha` is the commit just pushed. It can take a few seconds to appear; re-check rather than assume.
- Expected: one `Deploy` run. **Markdown-only changes do not deploy** (`paths-ignore: '**.md'`): then no run is expected; say so in the report.
- Wait for it: `gh run watch <id> --exit-status --interval 15` (~1.5–3 min; run it in the background if needed). GitHub's jobs endpoint sometimes answers 502: then poll `gh run list … --json status,conclusion` instead.
- On failure: `gh run view <id> --log-failed`, and quote the relevant lines in the report. Common causes: build/typecheck/lint error (nothing was deployed), SSH `Permission denied` (the `deploy` user's `authorized_keys` or the `VPS_SSH_KEY` secret), a missing required env value (the "Write .env" step names it; nothing was touched), a failed migration (`[migrate] failed: …`; nothing was uploaded, the database is as before that file; the pre-migration backup is in `<target>/backups`), `sudo: a password is required` (a sudoers rule is missing), or the restart check failing (the log includes the service's journal). A failed run leaves the target on the previous version unless the failure happened after the upload step.

### Report

Finish with a report in Spanish, in chat, shaped like this:

```markdown
## Informe de deploy · <dev | producción> · <fecha y hora>

**Commit:** `<sha corto>` — <mensaje>   (prod: the PR link, its merge commit and the commits promoted)
**Rama:** <rama local> → `<develop | main>`

### Cambios
- <resumen por área: dashboard / API / base de datos / config>

### Checks locales
| Check | Resultado |
|---|---|
| typecheck | |
| lint | |
| test:api | <resultado, o "no aplica"> |
(prod mode: replace with "Deploy en dev del mismo commit: <link>, éxito")

### Workflow
| Workflow | Resultado | Duración | Link |
|---|---|---|---|

### <Dev | Producción>
| Comprobación | Resultado |
|---|---|

### Notas
- <migraciones aplicadas, cambios que afectan a la app móvil (contrato de la API, rutas legacy), variables de entorno nuevas en el environment de GitHub, pasos manuales, o "Sin incidencias">
```

- State outcomes plainly: if the workflow failed, the report says it failed and why; if something was skipped, say so.
- Include the run URL (`gh run view <id> --json url`).
