#!/usr/bin/env bash
# Runs the database migrations on the VPS, as the target's service user, with its env.
# Called by the deploy workflow before the new code is uploaded:
#   sudo -u mibauu     /usr/bin/bash /opt/mibauu/app/scripts/migrate-production.sh      (prod)
#   sudo -u mibauu-dev /usr/bin/bash /opt/mibauu-dev/app/scripts/migrate-production.sh  (dev)
# (allowed for the `deploy` user in /etc/sudoers.d/; see docs/claude/production.md).
# The target folder is the one this script lives in: <target>/app/scripts/.
set -euo pipefail

target_dir="$(cd "$(dirname "$0")/../.." && pwd)"

# First deploy of a target: no node_modules (with `pg`) yet. Nothing to run with; the
# migrations run on the next deploy.
if [ ! -d "$target_dir/app/node_modules/pg" ]; then
  echo "[migrate] no node_modules in $target_dir/app yet (first deploy): skipped"
  exit 0
fi

set -a
# shellcheck disable=SC1091
. "$target_dir/.env"
set +a

cd "$target_dir/app"
exec node scripts/migrate.mjs --backup-dir "$target_dir/backups"
