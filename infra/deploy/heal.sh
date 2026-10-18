#!/usr/bin/env bash
# Restarts a container that Docker reports "unhealthy" (its health check in docker-compose.yml failed 3 times in a row: a hung api,
# web page server or worker loop). Run by monitor.sh before its checks; prints one line per action, which monitor.sh turns into an
# alert, and prints nothing when all is well.
# At most one restart per container every 15 minutes (HEAL_MIN_SECONDS): a container that is unhealthy again right after a restart is
# reported but not restarted in a loop. The database is never restarted here; restarting the api would not fix a database problem.
set -euo pipefail

REPO_DIR=${REPO_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}
STATE_DIR=${HEAL_STATE_DIR:-/var/lib}
MIN_SECONDS=${HEAL_MIN_SECONDS:-900}
COMPOSE=(docker compose --env-file "$REPO_DIR/infra/deploy/.env" -f "$REPO_DIR/infra/deploy/docker-compose.yml")
now=$(date +%s)

for service in api web worker; do
  cid=$("${COMPOSE[@]}" ps --quiet "$service" 2>/dev/null | head -n 1 || true)
  [ -n "$cid" ] || continue
  health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$cid" 2>/dev/null || echo none)
  [ "$health" = unhealthy ] || continue

  state="$STATE_DIR/timekeeper-heal.$service"
  last=$(cat "$state" 2>/dev/null || echo 0)
  if [ $((now - last)) -ge "$MIN_SECONDS" ]; then
    if docker restart "$cid" >/dev/null 2>&1; then
      echo "$now" >"$state" 2>/dev/null || true
      echo "container $service was unhealthy and was restarted automatically"
    else
      echo "container $service is unhealthy and could not be restarted"
    fi
  else
    echo "container $service is unhealthy again within $((MIN_SECONDS / 60)) minutes of its last automatic restart (not restarted again)"
  fi
done
