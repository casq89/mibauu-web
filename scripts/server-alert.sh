#!/usr/bin/env bash
# Resource alerts for the VPS: emails (through Resend) when RAM or CPU stay high for a while,
# or when the disk fills up, and again when it is back to normal.
# Installed as /usr/local/bin/mibauu-alert (root, chmod 750), run every minute by /etc/cron.d/mibauu-alert:
#   * * * * * root /usr/local/bin/mibauu-alert >> /var/log/mibauu-alert.log 2>&1
# `mibauu-alert --test` sends a test email with the current readings.
#
# Settings in /etc/mibauu-alert.conf (root, chmod 600; never in this repo, which is public):
#   ALERT_TO=someone@example.com                         required
#   ALERT_FROM='mibauu alertas <contacto@mibauu.com>'    optional
#   RAM_PCT=90 CPU_PCT=95 SUSTAIN_MIN=10 DISK_PCT=85 REMIND_MIN=240   optional
# The Resend key is production's RESEND_API_KEY, read from /opt/mibauu/.env so it follows its
# rotations. That file belongs to the app user: it is parsed, never sourced, so nothing in it runs as root.
set -euo pipefail

CONF=/etc/mibauu-alert.conf
APP_ENV=/opt/mibauu/.env
STATE=/var/lib/mibauu-alert

ALERT_FROM='mibauu alertas <contacto@mibauu.com>'
RAM_PCT=90      # memory in use (100 - MemAvailable), sustained
CPU_PCT=95      # CPU busy over the last minute, sustained
SUSTAIN_MIN=10  # consecutive minutes above the limit before alerting
DISK_PCT=85     # use of /, alerts at once
REMIND_MIN=240  # while a problem lasts, repeat the email every this many minutes

log() { echo "$(date -u '+%F %T') [mibauu-alert] $*"; }

if [ "$(id -u)" != 0 ]; then
  echo "run as root" >&2
  exit 1
fi

# shellcheck source=/dev/null
. "$CONF"
: "${ALERT_TO:?ALERT_TO missing in $CONF}"

install -d -m 700 "$STATE"
exec 9> "$STATE/lock"
flock -n 9 || exit 0

resend_key() {
  local key
  key=$(sed -n 's/^RESEND_API_KEY=//p' "$APP_ENV" | head -n 1)
  key=${key#\'}
  key=${key%\'}
  [ -n "$key" ] || { log "RESEND_API_KEY not found in $APP_ENV"; return 1; }
  printf '%s' "$key"
}

# Prints "busy total" jiffies from /proc/stat. Steal time counts as idle: it is the host's, not ours.
cpu_counters() {
  awk '/^cpu /{busy=$2+$3+$4+$7+$8; total=busy+$5+$6+$9; print busy, total}' /proc/stat
}

cpu_percent() {
  local prev now b0 t0 b1 t1
  now=$(cpu_counters)
  if [ "${1:-}" = sample ]; then
    prev=$now
    sleep 1
    now=$(cpu_counters)
  else
    prev=$(cat "$STATE/cpu" 2> /dev/null || echo "$now")
    echo "$now" > "$STATE/cpu"
  fi
  read -r b0 t0 <<< "$prev"
  read -r b1 t1 <<< "$now"
  if [ "$t1" -gt "$t0" ]; then echo $(( (b1 - b0) * 100 / (t1 - t0) )); else echo 0; fi
}

ram_percent() {
  awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{print int((t-a)*100/t)}' /proc/meminfo
}

disk_percent() {
  df -P / | awk 'NR==2{sub("%","",$5); print $5}'
}

report() {
  # Runs in a subshell ($(report)): best effort, `ps | head` ends with SIGPIPE under pipefail.
  set +e +o pipefail
  echo "Servidor: $(hostname)"
  echo "Hora: $(date -u '+%F %T') UTC"
  echo
  echo "RAM: ${ram}% en uso (límite ${RAM_PCT}% durante ${SUSTAIN_MIN} min)"
  echo "CPU: ${cpu}% último minuto (límite ${CPU_PCT}% durante ${SUSTAIN_MIN} min)"
  echo "Disco /: ${disk}% (límite ${DISK_PCT}%)"
  echo "Carga: $(cut -d' ' -f1-3 /proc/loadavg)   Encendido: $(uptime -p)"
  echo
  free -m
  echo
  echo "== Servicios =="
  for svc in mibauu-web mibauu-dev postgresql caddy fail2ban; do
    printf '%-12s %s\n' "$svc" "$(systemctl is-active "$svc" 2> /dev/null || true)"
  done
  echo
  echo "== Procesos con más RAM =="
  ps -eo user:12,pid,pmem,rss,etime,args --sort=-rss | head -n 8 | cut -c1-180
  echo
  echo "== Procesos con más CPU (ahora) =="
  top -b -c -n 2 -d 1 -o %CPU -w 180 | awk '/^top -/{n++} n==2' | sed -n '7,14p'
}

send_email() {
  local subject=$1 key body payload code resp
  key=$(resend_key) || return 1
  body=$(report)
  payload=$(F="$ALERT_FROM" T="$ALERT_TO" S="$subject" python3 -c \
    'import json,os,sys; print(json.dumps({"from":os.environ["F"],"to":[os.environ["T"]],"subject":os.environ["S"],"text":sys.stdin.read()}))' \
    <<< "$body")
  resp=$(mktemp)
  # The key goes in through a file descriptor, never on the command line (visible in ps).
  code=$(curl -sS --max-time 20 -o "$resp" -w '%{http_code}' \
    -H @<(printf 'Authorization: Bearer %s\n' "$key") \
    -H 'Content-Type: application/json' \
    --data-binary @- https://api.resend.com/emails <<< "$payload") || code=000
  if [ "${code:0:1}" = 2 ]; then
    log "sent: $subject"
    rm -f "$resp"
  else
    log "Resend answered $code: $(head -c 300 "$resp")"
    rm -f "$resp"
    return 1
  fi
}

# check NAME LABEL VALUE LIMIT MINUTES: alert once VALUE >= LIMIT for MINUTES runs in a row,
# remind every REMIND_MIN while it lasts, and send "resolved" when it drops below.
check() {
  local name=$1 label=$2 value=$3 limit=$4 minutes=$5 count last now
  now=$(date +%s)
  count=$(cat "$STATE/$name.count" 2> /dev/null || echo 0)
  if [ "$value" -ge "$limit" ]; then
    count=$((count + 1))
    echo "$count" > "$STATE/$name.count"
    [ "$count" -ge "$minutes" ] || return 0
    if [ ! -f "$STATE/$name.alert" ]; then
      send_email "[ALERTA $(hostname)] $label al ${value}%" && echo "$now" > "$STATE/$name.alert"
    else
      last=$(cat "$STATE/$name.alert")
      if [ $((now - last)) -ge $((REMIND_MIN * 60)) ]; then
        send_email "[SIGUE $(hostname)] $label al ${value}%" && echo "$now" > "$STATE/$name.alert"
      fi
    fi
  else
    echo 0 > "$STATE/$name.count"
    if [ -f "$STATE/$name.alert" ]; then
      send_email "[RESUELTO $(hostname)] $label al ${value}%" && rm -f "$STATE/$name.alert"
    fi
  fi
  return 0
}

ram=$(ram_percent)
disk=$(disk_percent)

if [ "${1:-}" = --test ]; then
  cpu=$(cpu_percent sample)
  send_email "[PRUEBA $(hostname)] alertas del servidor"
  exit
fi

cpu=$(cpu_percent)
check ram "RAM" "$ram" "$RAM_PCT" "$SUSTAIN_MIN"
check cpu "CPU" "$cpu" "$CPU_PCT" "$SUSTAIN_MIN"
check disk "Disco /" "$disk" "$DISK_PCT" 1
