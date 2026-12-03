#!/usr/bin/env bash
# Replaces the dev environment's data on the VPS with a fresh copy of production:
# the database (mibauu -> mibauu_dev) and the images (/opt/mibauu/uploads -> /opt/mibauu-dev/uploads).
# Installed as /usr/local/bin/mibauu-refresh-dev (root, chmod 750) and run by hand, as root.
#
# Dev ends up with prod's schema and its schema_migrations table: the next dev deploy applies
# the migrations that dev has and prod does not have yet. Everything dev had is lost.
# The copy holds real customer data: dev.mibauu.com must stay behind Caddy's basic auth.
set -euo pipefail

PROD_DB=mibauu
DEV_DB=mibauu_dev
DEV_ROLE=mibauu_dev
PROD_UPLOADS=/opt/mibauu/uploads/
DEV_UPLOADS=/opt/mibauu-dev/uploads/
DEV_SERVICE=mibauu-dev
DEV_USER=mibauu-dev

log() { echo "[refresh-dev] $*"; }

if [ "$(id -u)" != 0 ]; then
  echo "run as root" >&2
  exit 1
fi

dump=$(mktemp /root/mibauu-refresh-dev.XXXXXX)
trap 'rm -f "$dump"' EXIT

was_active=false
if systemctl is-active --quiet "$DEV_SERVICE"; then
  was_active=true
  log "stopping $DEV_SERVICE"
  systemctl stop "$DEV_SERVICE"
fi

log "dumping $PROD_DB"
sudo -u postgres pg_dump -Fc --no-owner --no-acl -d "$PROD_DB" > "$dump"

log "replacing $DEV_DB"
sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d "$DEV_DB" \
  -c "DROP SCHEMA public CASCADE" \
  -c "CREATE SCHEMA public AUTHORIZATION $DEV_ROLE"
# --role: every restored object is owned by the dev role, never by prod's.
sudo -u postgres pg_restore --no-owner --no-acl --role="$DEV_ROLE" --exit-on-error \
  -d "$DEV_DB" < "$dump"

log "copying images"
rsync -a --delete --chown="$DEV_USER:$DEV_USER" "$PROD_UPLOADS" "$DEV_UPLOADS"

if [ "$was_active" = true ]; then
  log "starting $DEV_SERVICE"
  systemctl start "$DEV_SERVICE"
fi

log "done: $(sudo -u postgres psql -tA -d "$DEV_DB" -c 'SELECT count(*) FROM orders') orders, $(find "$DEV_UPLOADS" -type f | wc -l) images"
