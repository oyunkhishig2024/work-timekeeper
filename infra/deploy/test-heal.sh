#!/usr/bin/env bash
# Offline test of heal.sh with a fake docker: only an "unhealthy" api, web or worker is restarted, at most once per interval.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
pass=0
fail=0
check() { if [ "$2" = "$3" ]; then pass=$((pass + 1)); echo "  PASS  $1"; else fail=$((fail + 1)); echo "  FAIL  $1 (got '$2', want '$3')"; fi; }

mkdir -p "$t/bin" "$t/repo/infra/deploy" "$t/state"
cp "$here/heal.sh" "$t/repo/infra/deploy/"
touch "$t/repo/infra/deploy/.env" "$t/repo/infra/deploy/docker-compose.yml"

# fake docker: `compose ... ps --quiet <service>` -> "cid-<service>" (nothing when T_NO_CONTAINERS is set),
# `inspect ... <cid>` -> the health from T_HEALTH_<service> (default "healthy"; "none" = no health check), `restart <cid>` is logged
cat >"$t/bin/docker" <<'FAKE'
#!/usr/bin/env bash
echo "docker $*" >>"$T_LOG"
case "$1" in
  compose)
    [ -z "${T_NO_CONTAINERS:-}" ] || exit 0
    echo "cid-${*: -1}" ;;
  inspect)
    service=${*: -1}; service=${service#cid-}
    var="T_HEALTH_$service"
    echo "${!var:-healthy}" ;;
  restart) [ -z "${T_RESTART_FAILS:-}" ] || exit 1 ;;
esac
FAKE
chmod +x "$t/bin/docker"
export PATH="$t/bin:$PATH" T_LOG="$t/log" HEAL_STATE_DIR="$t/state" REPO_DIR="$t/repo"
run() { : >"$T_LOG"; bash "$t/repo/infra/deploy/heal.sh" >"$t/out" 2>&1; }
restarts() { grep -c '^docker restart' "$T_LOG" || true; }

echo "== everything healthy"
run
check "prints nothing" "$(wc -c <"$t/out" | tr -d ' ')" 0
check "restarts nothing" "$(restarts)" 0

echo "== no containers at all"
T_NO_CONTAINERS=1 run
check "prints nothing and does not fail" "$(wc -c <"$t/out" | tr -d ' ')" 0

echo "== the api is unhealthy"
T_HEALTH_api=unhealthy run
check "restarts the api" "$(grep -c '^docker restart cid-api$' "$T_LOG")" 1
check "and says so" "$(grep -c 'api was unhealthy and was restarted' "$t/out")" 1
check "touches nothing else" "$(restarts)" 1

echo "== unhealthy again right away: reported, not restarted in a loop"
T_HEALTH_api=unhealthy run
check "no second restart" "$(restarts)" 0
check "but it is reported" "$(grep -c 'not restarted again' "$t/out")" 1

echo "== after the waiting time it may be restarted again"
HEAL_MIN_SECONDS=0 T_HEALTH_api=unhealthy run
check "restarts again" "$(restarts)" 1

echo "== a worker that hangs is restarted; a container that is still starting or has no health check is left alone"
rm -f "$t/state/"*
T_HEALTH_worker=unhealthy T_HEALTH_web=starting T_HEALTH_api=none run
check "only the worker is restarted" "$(grep -c '^docker restart' "$T_LOG")$(grep -c '^docker restart cid-worker$' "$T_LOG")" 11

echo "== the database and the proxy are never restarted here"
rm -f "$t/state/"*
T_HEALTH_postgres=unhealthy T_HEALTH_caddy=unhealthy run
check "nothing is restarted" "$(restarts)" 0

echo "== a restart that fails is reported"
rm -f "$t/state/"*
T_HEALTH_web=unhealthy T_RESTART_FAILS=1 run
check "says it could not restart" "$(grep -c 'could not be restarted' "$t/out")" 1

echo "== monitor.sh runs it and reports what it did"
check "monitor.sh calls heal.sh" "$(grep -c 'heal.sh' "$here/monitor.sh")" 3

echo "RESULT: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
