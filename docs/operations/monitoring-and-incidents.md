# Monitoring and incident plan (pilot)

## 1. Monitoring (15 minutes)

Two checks, because a server that is completely down cannot report itself.

**a) From the server (`infra/deploy/monitor.sh`, every 5 minutes).** Checks the site over HTTPS, the 5 containers, disk space, memory, swap and CPU load (limits `MONITOR_MEM_FREE_PERCENT` 10, `MONITOR_SWAP_PERCENT` 60, `MONITOR_LOAD_PER_CORE` 1.5), a container stopped for lack of memory, and the age of the
newest backup. It sends a message when something turns bad, a reminder every 6 hours, and a message when it recovers.

1. Choose where messages go. Simplest: the free **ntfy** app (Android/iOS). Install it, subscribe to a topic with a long random name,
   e.g. `timekeeper-7f3k9x2m-alerts` (anyone who knows the name can read the alerts, so make it hard to guess). The address is `https://ntfy.sh/<topic>`.
   (Telegram, Slack or Discord webhooks also work: any URL that accepts a plain text POST.)
2. On the server: `cd ~/work-timekeeper && git pull && sudo bash infra/deploy/monitor-setup.sh 'https://ntfy.sh/<topic>'`.
3. Test the address: `curl -d 'test' 'https://ntfy.sh/<topic>'` must show up on your phone.
4. Test the check: `docker compose --env-file infra/deploy/.env -f infra/deploy/docker-compose.yml stop worker`, wait 5 minutes: you get «PROBLEM: container worker is not running». Start it again: «RECOVERED».

**b) Automatic restart and the database check.** The monitor restarts an `api`, `web` or `worker` container whose health check keeps failing (`heal.sh`, at most once per 15 minutes each) and tells you in the same message. It also checks `/v1/health/ready`: «the site answers but its database does not» means look at PostgreSQL (`docker compose ... logs --tail 50 postgres`); restarting the api does not help.

**c) From outside (free).** Create an account at an uptime service (for example UptimeRobot), add an HTTPS monitor on `https://<domain>/v1/health`
every 5 minutes with email/SMS to you and your partner. This one also tells you when the whole server or its network is down.

**d) Is the monitor itself alive? (heartbeat).** In the uptime service add a **Heartbeat** monitor (UptimeRobot: "Heartbeat", every 5 minutes, grace 10 minutes). It gives a URL. On the server: `cd ~/work-timekeeper && git pull && sudo bash infra/deploy/monitor-setup.sh 'https://ntfy.sh/<topic>' '<heartbeat url>'`. Every finished run of `monitor.sh` pings that URL; when the pings stop (cron or the script is dead, the server is down) the service emails you. The URL is kept in `/etc/timekeeper-backup.env` (`HEARTBEAT_URL`). Offline test: `bash infra/deploy/test-monitor-heartbeat.sh`.

**e) Unexpected errors in the application.** `infra/deploy/error-alert.sh` (cron every 5 minutes, installed by `monitor-setup.sh`) counts the `ERROR` lines of the api and worker logs since its last run and sends one message to the same alert address: «ERROR: 3 unexpected error(s) in the application log … Request ids: …». It never includes the error text (it can contain personal data); find the line with `docker compose --env-file infra/deploy/.env -f infra/deploy/docker-compose.yml logs api | grep <request id>`. At most one message every 30 minutes (`ERROR_ALERT_MIN_GAP` seconds); errors in between are added to the next message. Expected refusals (wrong password, validation, 4xx) are not errors and are not counted. Offline test: `bash infra/deploy/test-error-alert.sh`. The api and worker run with `node --enable-source-maps`, so the stack trace in the log names the original TypeScript file and line (`apps/api/src/...ts:140`), not the compiled file.

The API additionally warns Org Admins in the web app (push) about suspicious sign-ins and devices; keep push on for the admin accounts.

## 2. Incident plan (one page; fill in the names)

**Roles:** Incident lead, backup, lawyer: the names and phone numbers are NOT written here (a repository's history is permanent and can be copied, even a private one). They are in the owner's password manager (entry «Timekeeper incident contacts») and on a printed card kept with the backup key copies. Hosting support: DigitalOcean ticket.

**What counts as an incident:** personal data seen, copied or changed by someone who should not; a lost admin phone or password; a stolen backup key;
the server taken over; ransomware; a data export sent to the wrong person.

1. **Detect and write down** the time, who noticed, and what was seen. Keep screenshots. Do not delete logs.
2. **Contain (first hour).**
   - Lost or suspected admin account: Org Admin disables the user (web: Хэрэглэгчид) or, on the server,
     `docker compose … exec api node apps/api/dist/cli/create-user.js` is NOT for this; use the web screen. All sessions of a disabled user end immediately.
   - Suspected server access: change the SSH access (DigitalOcean console → Access), `sudo bash infra/deploy/firewall.sh`, and rotate secrets:
     `JWT_SECRET` (signs everyone out; safe to change in `infra/deploy/.env` + `up -d`). **Do not change `DATA_ENCRYPTION_KEY`** without asking: stored 2FA secrets become unreadable.
   - Attack traffic: see `docs/security/ddos-response-plan.md`.
   - Do not turn the server off unless you must: you may lose evidence in memory. A snapshot (DigitalOcean → Snapshots) keeps it.
3. **Assess:** what data, which organizations, how many people, since when. The audit log (`audit_log`) and the API logs (`docker compose logs api`) say who did what.
4. **Notify:** the affected employer(s) without delay [deadline to be confirmed by the lawyer], then the competent authority and the people concerned
   **as the law requires** [lawyer to fill in: authority, deadline, content]. Use plain facts: what happened, which data, what we did, what they should do.
5. **Recover:** restore from backup if data was changed (`docs/operations/pilot-server-safety.md`, step 3), fix the cause, change every password/key that was exposed.
6. **Review within a week:** what happened, why it was possible, what changes. Add it to this page.

Keep a printed copy of this page and the phone numbers: you may not be able to open the server when you need them.

## Memory, swap and sizing

- A 2 GB server needs swap for short peaks (a deploy build, a heavy report): `sudo bash infra/deploy/swap.sh` (once; creates a 2 GB swap file, `vm.swappiness=10`; does nothing if swap exists).
- Every container has a memory cap in `infra/deploy/docker-compose.yml` (`mem_limit`: postgres 1 GB, api 640 MB, worker 512 MB, web 640 MB, caddy 192 MB). They are caps, not reservations; raise them when the server grows. Real use: `docker stats --no-stream` and `free -h`.
- When `monitor.sh` reports memory, swap or load problems repeatedly, move to the next droplet size (2 vCPU / 4 GB) before anything else.

## Weekly usage summary

`monitor-setup.sh` also installs `infra/deploy/usage-report.sh` (Monday 10:30 in Ulaanbaatar). It sends one message to the same alert address: per organization the active employees, events in the last 7 days and the last event; database size and the three biggest tables; disk, backup and point-in-time archive sizes; growth since last week and about how many weeks until the disk is full at that pace; memory and load; and how many calls were refused (phone limits, blocked addresses). Run it by hand any time: `sudo bash infra/deploy/usage-report.sh`. Offline test: `TEST_DATABASE_URL=... bash infra/deploy/test-usage-report.sh`.

A sudden jump in "events in 7 days" or in growth is the early sign of a buggy phone-app version or a stolen login. The phone limits (`apps/api/src/attendance/README.md`) cap the damage meanwhile.

## Disk: Docker build cache

Each rebuild leaves several GB of Docker build cache. `infra/deploy/update.sh` removes cache older than 24 hours after every healthy update, a Sunday job removes cache older than 3 days, and the weekly usage summary shows the cache size. If the disk alert fires anyway: `docker system df` shows what is using space, `docker builder prune -f` frees the cache (running containers and data volumes are never touched).

## Container log rotation

Every container in `infra/deploy/docker-compose.yml` keeps at most 3 log files of 10 MB (`x-logging`), so logs cannot fill the
disk. Changing this setting recreates the containers once (Postgres restarts for a few seconds).
