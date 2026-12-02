#!/usr/bin/env bash
# Runs the database migrations on the VPS, as the `mibauu` user, with the production env.
# Called by the deploy workflow before the new code is uploaded:
#   sudo -u mibauu /usr/bin/bash /opt/mibauu/app/scripts/migrate-production.sh
# (allowed for the `deploy` user in /etc/sudoers.d/mibauu-migrate; see docs/claude/production.md).
set -euo pipefail

set -a
# shellcheck disable=SC1091
. /opt/mibauu/.env
set +a

cd /opt/mibauu/app
exec node scripts/migrate.mjs --backup-dir /opt/mibauu/backups
