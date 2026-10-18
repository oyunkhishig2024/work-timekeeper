#!/usr/bin/env bash
# Tells the owner when the API or the worker logged an unexpected error (cron every 5 minutes, see monitor-setup.sh).
# It counts the ERROR lines of the application logs since its last run, and sends ONE short message to ALERT_WEBHOOK with the
# count and the request ids (an id finds the full line: docker compose ... logs api | grep <id>). The message never contains
# the error text: stack traces and messages can hold names or other personal data. Messages are at most one per
# ERROR_ALERT_MIN_GAP seconds (default 1800); errors in between are counted and added to the next message.
set -euo pipefail

CONF=${TK_BACKUP_ENV:-/etc/timekeeper-backup.env}
# shellcheck disable=SC1090
[ -f "$CONF" ] && . "$CONF"
REPO_DIR=${REPO_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}
STATE=${ERROR_ALERT_STATE:-/var/lib/timekeeper-error-alert.state}
MIN_GAP=${ERROR_ALERT_MIN_GAP:-1800}
COMPOSE=(docker compose --env-file "$REPO_DIR/infra/deploy/.env" -f "$REPO_DIR/infra/deploy/docker-compose.yml")

now=$(date +%s)
last_check=$((now - 300))
last_sent=0
pending=0
if [ -f "$STATE" ]; then
  read -r last_check last_sent pending <"$STATE" || true
fi
# A state file that is damaged or very old must not make the first run read days of logs.
[[ "$last_check" =~ ^[0-9]+$ ]] && [ "$last_check" -gt $((now - 3600)) ] || last_check=$((now - 300))
[[ "$last_sent" =~ ^[0-9]+$ ]] || last_sent=0
[[ "$pending" =~ ^[0-9]+$ ]] || pending=0
since=$(date -u -d "@$last_check" +%Y-%m-%dT%H:%M:%SZ)

total=0
detail=""
ids=()
for service in api worker; do
  if ! logs=$("${COMPOSE[@]}" logs --no-color --no-log-prefix --since "$since" "$service" 2>/dev/null); then
    continue
  fi
  lines=$(grep -E '^\[Nest\] .* ERROR \[' <<<"$logs" || true)
  [ -n "$lines" ] || continue
  n=$(grep -c '' <<<"$lines")
  total=$((total + n))
  detail="$detail $service $n;"
  while IFS= read -r id; do
    ids+=("$id")
  done < <(grep -oE 'request [0-9a-f]{8}-[0-9a-f-]{27}' <<<"$lines" | cut -d' ' -f2 | tail -n 3)
done

pending=$((pending + total))
if [ "$pending" -gt 0 ] && [ $((now - last_sent)) -ge "$MIN_GAP" ]; then
  text="ERROR: $pending unexpected error(s) in the application log (since the last alert; this run:${detail:- none})."
  if [ ${#ids[@]} -gt 0 ]; then
    text="$text Request ids: ${ids[*]}."
  fi
  text="$text Look: docker compose ... logs api | grep <id>"
  logger -t timekeeper-error-alert "$text"
  echo "$(date -u +%FT%TZ) $text"
  if [ -n "${ALERT_WEBHOOK:-}" ]; then
    curl -fsS -m 15 -H 'Content-Type: text/plain; charset=utf-8' --data-binary "Timekeeper: $text" "$ALERT_WEBHOOK" >/dev/null || true
  fi
  echo "$now $now 0" >"$STATE"
else
  echo "$now $last_sent $pending" >"$STATE"
fi
