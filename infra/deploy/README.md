# Server package (Docker + HTTPS)

Runs the whole service on one small Ubuntu server (2 GB RAM is enough for a pilot): PostgreSQL, API, worker,
admin web app and Caddy (automatic HTTPS). Only ports 80 and 443 are open; the database is not reachable
from the internet.

## First install (on the server, as root)

The repository is **private**, so a new server first needs a read-only deploy key (the live server already has one):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/tk_deploy -N "" -C "timekeeper-server"
cat ~/.ssh/tk_deploy.pub     # copy this one line
```

In GitHub: the repository, Settings, Deploy keys, Add deploy key; paste the line and leave "Allow write access" unticked.
Delete the key of a server that no longer exists in the same list. Then:

```bash
git clone -c core.sshCommand="ssh -i ~/.ssh/tk_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" git@github.com:oyunkhishig2024/work-timekeeper.git
cd work-timekeeper
git config core.sshCommand "ssh -i ~/.ssh/tk_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
sudo bash infra/deploy/setup.sh
```

The second `git config` line makes later `git pull` (and `update.sh`) use the same key. (Only if the repository is ever made
public again does a plain `git clone https://github.com/oyunkhishig2024/work-timekeeper.git` work.)

- Without `DOMAIN` the address is `<server-ip-with-dashes>.sslip.io` (free, valid HTTPS certificate, good for a pilot).
  With your own domain: point its DNS A record at the server, then `sudo DOMAIN=work.example.mn bash infra/deploy/setup.sh`.
- The script writes `infra/deploy/.env` with random secrets. **Back this file up privately**: losing
  `DATA_ENCRYPTION_KEY` makes stored 2FA secrets unreadable.
- It starts everything, creates tenant `310` and prints the command that creates the first Organization Admin.

## Adding a real domain to a running server (without a break)

A running server keeps answering on its old address (for example the sslip.io one, which phones with an older build use) while a new
name is added next to it. Do the steps in this order; the DNS record must exist **before** step 2, otherwise Caddy cannot get the
certificate and keeps retrying (and Let's Encrypt refuses after a few failures in an hour).

1. In the DNS of the domain (Cloudflare: the domain, DNS, Records, Add record): type `A`, name `app` (gives `app.example.com`),
   IPv4 address = the server's address, **proxy off** (grey cloud, "DNS only"). Wait until `https://dnschecker.org` shows the address,
   or until `nslookup app.example.com` on your computer answers it.
2. On the server: `echo 'EXTRA_DOMAIN=app.example.com' >> infra/deploy/.env`, then `bash infra/deploy/update.sh` (it recreates Caddy;
   `update.sh` checks the Caddy settings first, with the second name).
3. Check: `curl -s https://app.example.com/v1/health` answers `{"status":"ok",...}`, and the old address still does.
4. Point the phone app at the new name (`apps/mobile/eas.json`, `EXPO_PUBLIC_API_URL`, in the `preview` and `production` profiles) and
   build. Phones keep working on the old address until they install the new build.
5. Much later, when no phone uses the old address any more: set `DOMAIN=app.example.com` in `.env`, delete the `EXTRA_DOMAIN` line,
   and run `bash infra/deploy/update.sh`. (The monitor, `monitor.sh`, and `update.sh` check `DOMAIN`.)

Going back: delete the `EXTRA_DOMAIN` line and run `bash infra/deploy/update.sh`.

## Update after a code change

```bash
bash infra/deploy/update.sh
```

It pulls the new version, rebuilds and restarts (and restarts Caddy for a few seconds when its settings file `Caddyfile` changed, because Caddy only reads it at start; the new file is checked with `caddy validate` first and an invalid one is not applied), checks that the site answers, writes the deploy log (`/var/log/timekeeper-deploys.log`) and only then removes build cache older than 24 hours and unused images (every build leaves several GB behind; before this script existed the cache grew to 24 GB). If the site does not answer, nothing is logged or cleaned up and the script says how to go back.

**Going back to an earlier version:**

```bash
bash infra/deploy/update.sh --list           # the last 10 healthy deploys (time, commit, what changed)
bash infra/deploy/update.sh --previous       # the version that ran before the current one
bash infra/deploy/update.sh <commit>         # any commit from `git log --oneline`
bash infra/deploy/update.sh                  # later: back to the newest version of main
```

Going back does **not** undo database changes: the older code runs on the newer database. That is safe when the newer migrations only added things (the usual case: new tables, columns, indexes); the script lists the migrations it is skipping and asks before going on (`--yes` skips the question). A change that removed or renamed a column needs a database restore instead (`docs/operations/backup-and-restore.md`). Keep migrations additive. Test: `bash infra/deploy/test-update.sh`.

`monitor-setup.sh` also installs a Sunday cleanup of build cache older than 3 days.

Migrations run automatically (`migrate` service) before the API starts.

**Once, when updating a server installed before migration 0032:** run `sudo bash infra/deploy/app-login.sh` after `git pull` and before the rebuild. It adds `APP_DB_PASSWORD` to `.env` and sets the password of the limited database login `tk_app`. The API and worker connect as `tk_app` (not the database owner, so a leaked API credential cannot create, drop or read tables directly); only the `migrate` job uses the owner. Without that variable compose refuses to start with "run infra/deploy/app-login.sh first". A fresh install does this in `setup.sh`.

`baseline-310.sql` (run by `setup.sh`, safe to repeat) gives tenant 310 the default reasons, attendance rules, a Mon–Fri 08:30–17:30 working week and a DRAFT consent text. Without a working week nobody is expected and phones watch no places.

## Mobile app

Set `EXPO_PUBLIC_API_URL` in `apps/mobile/eas.json` (profile `preview`) to `https://<address>` before building.

## Firewall and backups (pilot)

`sudo bash infra/deploy/firewall.sh` (ufw: only 22, 80, 443) and `sudo bash infra/deploy/backup-setup.sh` (nightly encrypted dump of the database, uploaded files and `.env`; restore with `infra/deploy/restore.sh`). `sudo bash infra/deploy/monitor-setup.sh '<alert url>'` adds 5-minute health alerts (site, containers, disk, backup age). Step by step, with the restore test and reboot check: [`docs/operations/pilot-server-safety.md`](../../docs/operations/pilot-server-safety.md). The age private key is shown once and must be kept off the server. The scripts must stay `shellcheck`-clean.

## Point-in-time recovery of the database

`sudo bash infra/deploy/pitr-setup.sh`, then rebuild (the database container uses `postgres.Dockerfile`, with WAL archiving). Restore to any minute: [`docs/operations/pitr-docker.md`](../../docs/operations/pitr-docker.md). Without `BACKUP_AGE_RECIPIENT` in `.env` compose refuses to start with "run infra/deploy/pitr-setup.sh first".

## Not covered here

Point-in-time recovery (see `infra/backup/README.md`, needs PostgreSQL on the host, not the container), Cloudflare/WAF in front (see `docs/security/README.md`), monitoring.
Local files are kept in the Docker volumes `pgdata`, `storage`, `caddy_data`. `ATTESTATION_MODE=disabled` is for the pilot only.

## Cache rules (Caddyfile)

Fingerprinted files under `/_next/static` keep Next.js's one-year `immutable` header, `icon.svg` and the manifest get one day, `sw.js`
keeps its own no-cache rule, and every web page is sent with `Cache-Control: no-cache` (it is revalidated, a 304 when unchanged). Next.js
labels its pages `s-maxage=31536000`; a CDN in front would obey that and serve old HTML after a deploy. `/v1` (the API) is never given a
cache header here. Both Caddyfiles are checked in CI with `caddy validate`.

## Health checks and automatic recovery

- `GET /v1/health` is **liveness** (the api answers; no database). The deploy check in `update.sh` and the external uptime check use it.
  `GET /v1/health/ready` is **readiness**: the api and its database answer, otherwise `503 DATABASE_UNAVAILABLE`.
- `docker-compose.yml` has container health checks for `postgres`, `api` (liveness), `web` (the login page) and `worker` (its minute loop
  touches `/tmp/worker-heartbeat`; the file may be up to 15 minutes old because a tick can run for minutes).
- Docker itself only labels a container "unhealthy". `monitor.sh` (every 5 minutes) runs `heal.sh` first: an `api`, `web` or `worker` that is
  unhealthy is restarted, at most once per 15 minutes per container, and the action is reported as an alert. The database and Caddy are never
  restarted automatically. When the site answers but `/v1/health/ready` does not, the monitor alerts (a restart would not fix a database).
- The worker's two periodic jobs (the attendance tick every minute, the push dispatch every 15 seconds) take a PostgreSQL advisory lock
  (`DatabaseService.tryWithLock`), so two workers never run the same job at once (a deploy overlap, or a second copy later).
- Not done on purpose: several api copies, auto-scaling, read replicas. See the load-balancing review: the first steps would be a bigger
  droplet, then Redis (`REDIS_URL`) for the shared rate-limit state, shared file storage and a second api copy behind Caddy.
