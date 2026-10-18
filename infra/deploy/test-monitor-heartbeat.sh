#!/usr/bin/env bash
# Offline test of the heartbeat ping at the end of monitor.sh (docker, curl and logger are replaced by stubs).
#   bash infra/deploy/test-monitor-heartbeat.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/repo/infra/deploy" "$tmp/backups"
echo "DOMAIN=example.test" >"$tmp/repo/infra/deploy/.env"
touch "$tmp/repo/infra/deploy/docker-compose.yml"
cat >"$tmp/bin/curl" <<'STUB'
#!/usr/bin/env bash
echo "$*" >>"$CURL_LOG"
STUB
printf '#!/usr/bin/env bash\nexit 0\n' >"$tmp/bin/docker"
printf '#!/usr/bin/env bash\nexit 0\n' >"$tmp/bin/logger"
chmod +x "$tmp/bin/"*

pass=0
fail=0
check() { # name condition-exit-code
  if [ "$2" -eq 0 ]; then pass=$((pass + 1)); echo "ok   $1"; else fail=$((fail + 1)); echo "FAIL $1"; fi
}
run() { # conf-file
  : >"$tmp/curl.log"
  PATH="$tmp/bin:$PATH" CURL_LOG="$tmp/curl.log" TK_BACKUP_ENV="$1" REPO_DIR="$tmp/repo" BACKUP_DIR="$tmp/backups" \
    MONITOR_STATE="$tmp/state" bash "$here/monitor.sh" >/dev/null 2>&1 || true
}

echo "HEARTBEAT_URL=https://hb.example.test/ping/abc" >"$tmp/with.env"
: >"$tmp/without.env"

run "$tmp/with.env"
grep -q 'https://hb.example.test/ping/abc' "$tmp/curl.log"
check "heartbeat is pinged when HEARTBEAT_URL is set (even though problems were found)" $?
[ "$(grep -c 'hb.example.test' "$tmp/curl.log")" -eq 1 ]
check "exactly one ping per run" $?

run "$tmp/without.env"
! grep -q 'hb.example.test' "$tmp/curl.log"
check "no ping without HEARTBEAT_URL" $?

echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
