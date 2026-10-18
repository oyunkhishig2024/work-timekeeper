#!/usr/bin/env bash
# Offline test of error-alert.sh (docker and curl are replaced by stubs).
#   bash infra/deploy/test-error-alert.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/repo/infra/deploy"
touch "$tmp/repo/infra/deploy/.env" "$tmp/repo/infra/deploy/docker-compose.yml"

# docker stub: prints what $FAKE_API_LOG / $FAKE_WORKER_LOG hold, and records its arguments
cat >"$tmp/bin/docker" <<'STUB'
#!/usr/bin/env bash
echo "$*" >>"$DOCKER_LOG"
case "$*" in
  *" api") cat "$FAKE_API_LOG" ;;
  *" worker") cat "$FAKE_WORKER_LOG" ;;
esac
STUB
cat >"$tmp/bin/curl" <<'STUB'
#!/usr/bin/env bash
echo "$*" >>"$CURL_LOG"
STUB
printf '#!/usr/bin/env bash\nexit 0\n' >"$tmp/bin/logger"
chmod +x "$tmp/bin/"*

pass=0
fail=0
check() { # name exit-code
  if [ "$2" -eq 0 ]; then pass=$((pass + 1)); echo "ok   $1"; else fail=$((fail + 1)); echo "FAIL $1"; fi
}
export DOCKER_LOG="$tmp/docker.log" CURL_LOG="$tmp/curl.log" FAKE_API_LOG="$tmp/api.log" FAKE_WORKER_LOG="$tmp/worker.log"
echo "ALERT_WEBHOOK=https://alerts.example.test/topic" >"$tmp/conf.env"
run() {
  : >"$CURL_LOG"
  PATH="$tmp/bin:$PATH" TK_BACKUP_ENV="$tmp/conf.env" REPO_DIR="$tmp/repo" ERROR_ALERT_STATE="$tmp/state" bash "$here/error-alert.sh" >/dev/null 2>&1
}

ID1=11111111-2222-3333-4444-555555555555
ID2=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee
cat >"$tmp/api.log" <<LOG
[Nest] 1  - 10/18/2026, 6:00:00 AM     LOG [RouterExplorer] Mapped {/v1/health, GET} route
[Nest] 1  - 10/18/2026, 6:00:01 AM    WARN [ProblemFilter] database pool exhausted, request $ID1
LOG
: >"$tmp/worker.log"

run
[ ! -s "$CURL_LOG" ]
check "no ERROR lines: no message (LOG and WARN lines are ignored)" $?

cat >"$tmp/api.log" <<LOG
[Nest] 1  - 10/18/2026, 6:01:00 AM   ERROR [ProblemFilter] request $ID1: TypeError: cannot read the name of Jane Doe
    at Object.<anonymous> (/app/apps/api/dist/x.js:1:1)
[Nest] 1  - 10/18/2026, 6:02:00 AM   ERROR [ProblemFilter] request $ID2: Error: boom
LOG
echo "[Nest] 1  - 10/18/2026, 6:03:00 AM   ERROR [AttendanceTicker] tick failed: Error: no database" >"$tmp/worker.log"
run
grep -q 'alerts.example.test/topic' "$CURL_LOG" && grep -q '3 unexpected error' "$CURL_LOG"
check "ERROR lines of api and worker are counted in one message" $?
grep -q "$ID1" "$CURL_LOG" && grep -q "$ID2" "$CURL_LOG"
check "the request ids are in the message" $?
! grep -qi 'Jane Doe\|TypeError\|boom' "$CURL_LOG"
check "the error text (possible personal data) is not in the message" $?
grep -q -- '--since' "$DOCKER_LOG"
check "only the logs since the last run are read" $?

run
[ ! -s "$CURL_LOG" ]
check "a second run right after does not send again (rate limit)" $?

# 40 minutes later: the errors held back are added to the next message
read -r lc ls pend <"$tmp/state"
echo "$lc $((ls - 2400)) $pend" >"$tmp/state"
run
grep -q 'unexpected error' "$CURL_LOG"
check "after the quiet gap the next message is sent" $?

echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
