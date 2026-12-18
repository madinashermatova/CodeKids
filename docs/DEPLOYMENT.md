# Deployment guide and runbook (Phase 10, task 10.7)

**Status: written, not executed on a server.** (Phase 13.1 reviewed it offline and fixed three problems, see §8.) Nothing has been deployed, no account or domain has been created and no
paid service chosen. Everything below is a plan for **one Linux VPS** (decision P10-1): Nginx or Caddy serves
the Angular static files and proxies `/api/` to the NestJS API on `127.0.0.1:3000`, PostgreSQL on the same
machine. Placeholders: `codekids.example` (domain), `codekids` (Linux user, database, role).
Items marked **[PO]** need the Product Owner: they involve money, accounts, a domain or real student data.

Files in `deploy/`: `nginx-codekids.conf`, `Caddyfile` (alternative), `security-headers.conf`,
`codekids-api.service`, `backup.sh`, `restore.sh`, `pg-env.sh`. The Nginx/Caddy/systemd files were written
against the documentation and **have not been run on a real server** (not even `nginx -t`).

## 1. Before anything is installed

| Need | Who | Notes |
|---|---|---|
| A VPS (Ubuntu LTS suggested, 1–2 vCPU, 2 GB RAM is plenty for a school) | **[PO]** | Paid; the provider is the PO's choice. |
| A domain name and DNS A/AAAA record to the VPS | **[PO]** | Needed for TLS. |
| Decision where off-server backups go (P10-4) | **[PO]** | Student data: private, access-controlled storage. |
| Real SUPER_ADMIN password (≥ 12 characters) | **[PO]** | Typed by the PO on the server, never in chat or git. |
| Real video hosting/YouTube channel | **[PO]** | Spec §9; paid hosting is a separate approval. |

## 2. One-time server setup

```bash
# as root / sudo
adduser --system --group --home /opt/codekids codekids
apt install -y nginx postgresql git ufw       # Node 24 from NodeSource or nvm for the build, see engines in package.json
ufw allow OpenSSH && ufw allow 80,443/tcp && ufw enable
```

- **Firewall:** only 22, 80 and 443 are open. The API listens on all interfaces on `PORT` (3000), so the
  firewall (not the app) keeps it private; check with `ss -ltnp` and from outside with `curl http://<ip>:3000`.
- **PostgreSQL:** create the role and database, no superuser:
  `sudo -u postgres psql -c "CREATE ROLE codekids LOGIN PASSWORD '<random>' CREATEDB"` and
  `sudo -u postgres createdb -O codekids codekids`. (`CREATEDB` is only needed for `restore.sh`.) Keep it on
  `localhost`; do not expose 5432.
- **Environment file** `/etc/codekids/api.env`, owner `root:codekids`, mode `640`, never committed:
  ```
  NODE_ENV=production
  PORT=3000
  FRONTEND_ORIGIN=https://codekids.example
  DATABASE_URL=postgresql://codekids:<password>@localhost:5432/codekids
  JWT_ACCESS_SECRET=<node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))">
  ACCESS_TOKEN_TTL_SECONDS=900
  REFRESH_TOKEN_TTL_DAYS=7
  TRUST_PROXY=1
  ```
  Use a **hex or base64url** database password (`openssl rand -hex 24`): the file is also `source`d by a shell in §3
  and the password sits inside a URL, so characters like `@ : / # & $ !` would break one or the other.
  The API **refuses to start** in production if `FRONTEND_ORIGIN` is not a bare `https://` origin, the secret or
  database URL look like placeholders, or `TRUST_PROXY` is 0 (task 10.4). `TRUST_PROXY=1` means exactly one proxy
  (Nginx/Caddy) in front: more would let clients forge their IP for rate limits, fewer would make every student
  share the proxy's address.

## 3. First release

```bash
sudo -u codekids git clone <repository> /opt/codekids && cd /opt/codekids   # remote and access: [PO]
sudo -u codekids npm ci                                  # also runs prisma generate
sudo -u codekids npm run build --workspace backend
sudo -u codekids npm run build:frontend
sudo -u codekids npm run check:csp --workspace frontend
sudo rsync -a --delete frontend/dist/codekids-frontend/browser/ /var/www/codekids/
```

Database (see also `docs/DATABASE.md`):

```bash
set -a; . /etc/codekids/api.env; set +a
cd /opt/codekids/backend
npm run prisma:status        # shows pending migrations
npm run prisma:deploy        # applies them. NEVER `prisma migrate dev` or `migrate reset` on a server
# Seed the SUPER_ADMIN once; the password is typed here, not stored:
read -rs SEED_ADMIN_PASSWORD; export SEED_ADMIN_PASSWORD SEED_ADMIN_USERNAME=admin
npm run db:seed; unset SEED_ADMIN_PASSWORD
```

`SEED_DEMO_STUDENT` stays unset: the seed refuses it in production. The seed never overwrites an existing admin.
Real students are created by the admin in the app.

Web server and API:

1. Nginx: copy `deploy/nginx-codekids.conf` to `/etc/nginx/sites-available/codekids`, symlink it in
   `sites-enabled`, copy `deploy/security-headers.conf` to `/etc/nginx/snippets/codekids-security-headers.conf`,
   replace `codekids.example`. Get certificates with certbot (`certbot --nginx -d codekids.example`; it also
   installs auto-renewal), then `nginx -t && systemctl reload nginx`.
   *Caddy instead:* install Caddy, put `deploy/Caddyfile` in `/etc/caddy/Caddyfile`, `systemctl reload caddy`;
   certificates are automatic. Use only one of the two.
2. API: copy `deploy/codekids-api.service` to `/etc/systemd/system/`, `systemctl daemon-reload`,
   `systemctl enable --now codekids-api`.
3. Backups: see section 6.

## 4. Verification after install (do all, in this order)

1. `curl -fsS https://codekids.example/api/v1/health` → `{"data":{"status":"ok","database":"up",…}}`.
2. `curl -sI https://codekids.example/` shows the CSP (Report-Only), `X-Content-Type-Options`,
   `Referrer-Policy`, `Permissions-Policy`; `curl -sI http://codekids.example/` redirects to https; `curl http://<ip>:3000/`
   from another machine must fail.
3. Log in as the admin in a real browser with DevTools open. Visit **every page of the student and admin
   areas** (including a YouTube lesson, an MP4 lesson, a Robo Maze level, the admin video preview and course
   cover images). Any "Content Security Policy" message in the console means the policy needs a source added.
   Only then switch `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in the snippet, reload Nginx and
   repeat the visit. (Student pages and Blockly were already verified enforced in development; admin pages were not.)
4. Real client IPs: make 11 wrong logins as one username from your own machine, expect `429`; from a second
   machine another username must still work. If everyone is limited together, `TRUST_PROXY` or the proxy's
   `X-Forwarded-For` is wrong.
5. HSTS: once HTTPS is stable, enable `Strict-Transport-Security` (commented in `security-headers.conf`; already
   on in the Caddyfile). Start with a short `max-age` if unsure; a wrong value locks browsers out.
6. Graceful stop: `systemctl restart codekids-api` while `journalctl -fu codekids-api` is open: the log shows a
   clean shutdown and the service returns within seconds. (Not yet tested on any machine.)
7. Take the first backup by hand (section 6) and restore it under a new name to prove the chain.

## 5. Releasing an update and rolling back

Release:

```bash
cd /opt/codekids && sudo -u codekids git fetch && sudo -u codekids git checkout <tag-or-commit>
sudo -u codekids npm ci && sudo -u codekids npm run build --workspace backend && sudo -u codekids npm run build:frontend
sudo -u codekids ./deploy/backup.sh                 # ALWAYS before touching the database (env loaded as in section 3)
cd backend && npm run prisma:status && npm run prisma:deploy
sudo rsync -a --delete ../frontend/dist/codekids-frontend/browser/ /var/www/codekids/
sudo systemctl restart codekids-api && curl -fsS https://codekids.example/api/v1/health
```

Rollback:

- **Code only (no migration in the release):** check out the previous tag, rebuild, rsync, restart.
- **Release with a migration:** Prisma migrations only go forward. Either ship a new corrective migration
  (preferred) or restore: stop the API, `restore.sh` the pre-release backup under a new name, check the counts,
  rename databases (`ALTER DATABASE codekids RENAME TO codekids_broken; ALTER DATABASE codekids_restored RENAME TO codekids;`),
  check out the previous code, start the API. Everything done between the backup and the rollback is lost, so
  do releases outside lesson hours.
- Destructive migrations (drops, type changes) need the PO's explicit approval beforehand (project rule).

## 6. Backups

- Daily timer (example), as the `codekids` user with the env loaded from a file readable only by it:
  `OnCalendar=*-*-* 02:30:00`, `ExecStart=/opt/codekids/deploy/backup.sh` with `BACKUP_DIR=/var/backups/codekids`,
  `KEEP_DAYS=14`, plus a second step copying the directory off the server **[PO: destination]**.
  A failed backup exits non-zero: make systemd mail or notify on `OnFailure=`.
- Test a restore on a new database name at least once a month (`restore.sh`; counts must match production).
- Backups hold student data: file mode 600, the off-server copy encrypted or in access-controlled private storage.

## 7. Day-to-day operations

| Task | How |
|---|---|
| Logs | `journalctl -u codekids-api` (production logs omit debug lines; unexpected errors carry a request id that the user also sees) |
| Status | `systemctl status codekids-api`, `/api/v1/health` |
| Reset a student's password | in the admin area (Students → Reset password) |
| Rotate `JWT_ACCESS_SECRET` | edit `api.env`, restart: all access tokens become invalid (students re-login or refresh once, 15-minute tokens) |
| Disk, security updates | `unattended-upgrades` for the OS; `npm audit` runs in CI (accepted findings: `docs/ARCHITECTURE.md` §11c) |
| Scale beyond one API instance | needs a shared rate-limit store first (P10-2 keeps counters in memory) |

## 8. Known gaps (honest list)

- **Phase 13.1 offline review fixed:** (1) `deploy/nginx-codekids.conf` used `http2 on;`, which Nginx 1.24 (Ubuntu 24.04) rejects: now
  `listen 443 ssl http2;`; (2) `deploy/Caddyfile` sent HSTS from day one, against §4 step 5: now commented; (3) the database-password
  note above. **Caddy is the recommended web server** (automatic certificates); Nginx stays as the alternative.
- CI **has** run on GitHub since 2026-12-17 (public repository): two early runs failed on real drift (engine copy test), later runs pass.

- Nothing here has run on a real server; expect small fixes at first install.
- No monitoring/alerting service is chosen (uptime check of `/api/v1/health` is the minimum; a free external
  uptime monitor is enough to start) **[PO]**.
- The build runs on the server (needs dev dependencies). A CI-built artifact would shrink the server's attack
  surface; consider it after the first deployment.
- Email delivery does not exist in the product (accounts are created by the admin), so there is no SMTP to set up.
