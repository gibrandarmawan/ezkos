# Deploying EZKos

Single-VPS deployment with Docker Compose:

```
GitHub Actions ──push main──▶ build API + web images ──▶ GHCR ──ssh──▶ VPS
                                                                      docker compose up -d
```

The VPS runs three containers: `db` (Postgres 16), `api` (Express, migrations on
start, reminder cron), and `web` (nginx serving the React SPA and proxying
`/api`, `/uploads`, `/webhook` to the API). Postgres and the API are only on the
internal Docker network; `web` publishes `WEB_PORT` (80 by default).

## One-time VPS setup

Requirements: a Linux VPS with Docker Engine + Compose plugin, a DNS record
(e.g. `ezkos.example.com`) pointing at it, ports 80/443 open.

```bash
# 1. Docker (if not installed)
curl -fsSL https://get.docker.com | sh

# 2. Deploy directory
sudo mkdir -p /opt/ezkos && sudo chown "$USER" /opt/ezkos
cd /opt/ezkos

# 3. Config
cp /path/to/repo/deploy/.env.prod.example .env   # or copy it by hand
nano .env                                        # set POSTGRES_PASSWORD, JWT_SECRET, Twilio, PUBLIC_BASE_URL

# 4. Allow the VPS to pull private images from GHCR (PAT with read:packages)
echo "<github-pat>" | docker login ghcr.io -u <github-username> --password-stdin
```

`docker-compose.prod.yml` lives in this directory (the workflow copies the
latest version on every deploy). GitHub Actions writes `BACKEND_IMAGE` and
`FRONTEND_IMAGE` (pinned to the commit SHA) into `.deploy.env`, so `.env` never
needs image tags.

### TLS

Twilio needs HTTPS for the webhook. Put a TLS terminator in front of the `web`
container — Caddy is the least work:

```bash
# /etc/caddy/Caddyfile
ezkos.example.com {
  reverse_proxy 127.0.0.1:8080
}
```

Then set `WEB_PORT=8080` in `/opt/ezkos/.env` and `PUBLIC_BASE_URL=https://ezkos.example.com`.
Point the Twilio WhatsApp sandbox webhook at `https://ezkos.example.com/webhook/whatsapp`.

### First dashboard login

The dashboard now requires a login; there is no public sign-up. Create the
first owner/manager account inside the running API container:

```bash
cd /opt/ezkos
docker compose -f docker-compose.prod.yml exec api \
  node dist/scripts/create-staff.js \
  --email owner@ezkos.local --password 'choose-a-strong-one' \
  --name "Owner" --phone 6281234567890 --role OWNER
```

Sign in at `https://ezkos.example.com/login`. Re-run the same command with a new
password to reset it. Managers can create further staff accounts from
**Penyewa & Pengguna → Tambah pengguna**.

`JWT_SECRET` must be set in `.env`; the API refuses to start in production
without it. Changing the secret signs everyone out.

## GitHub repository secrets

| Secret          | Purpose                                        |
| --------------- | ---------------------------------------------- |
| `VPS_HOST`      | Server IP / hostname                           |
| `VPS_USER`      | SSH user (member of the `docker` group)        |
| `VPS_SSH_KEY`   | Private key (ed25519) for that user            |
| `VPS_PORT`      | Optional, defaults to `22`                     |
| `VPS_DEPLOY_DIR`| Absolute path, e.g. `/opt/ezkos`               |

The workflow's `GITHUB_TOKEN` logs in to GHCR on the VPS for each deploy, so the
manual `docker login` above is only needed for the very first pull or for
operators pulling by hand.

`ci.yml` runs on every push/PR (backend typecheck + Prisma validate + build,
frontend build). `deploy.yml` runs on pushes to `main` and via **Run workflow**.
Change the branch there if you deploy from `staging` instead.

## What happens on deploy

1. Both images are built for `linux/amd64` and `linux/arm64` and pushed to
   `ghcr.io/<owner>/ezkos-backend` and `ghcr.io/<owner>/ezkos-frontend`, tagged
   with the commit SHA and `latest`.
2. The compose file is copied to the VPS.
3. `docker compose pull` fetches the new tags; `up -d` recreates only the
   containers whose image changed.
4. The API container runs `npx prisma migrate deploy` before booting, so schema
   changes ship with the code.

The `uploads` volume (`/data/uploads`) holds WhatsApp payment proofs and
survives redeploys; `pgdata` holds the database.

## Operations

```bash
cd /opt/ezkos

docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f api
docker compose -f docker-compose.prod.yml restart api

# Database backup
docker compose -f docker-compose.prod.yml exec -T db \
  pg_dump -U propman propman | gzip > backup-$(date +%F).sql.gz
```

### Migrating to another VPS

There is nothing provider-specific in the stack. The only state is the Postgres
volume (`pgdata`) and the `uploads` volume; config lives in `.env`; images come
from GHCR and are multi-arch (`amd64` + `arm64`), so x86 and ARM hosts both work.

1. Provision the new host (Docker + Compose), create the deploy directory, and
   copy `.env` there. Leave the old host running.

2. On the old host, back up the database and uploads:

   ```bash
   cd /opt/ezkos
   docker compose -f docker-compose.prod.yml exec -T db \
     pg_dump -U propman propman | gzip > backup.sql.gz
   # The volume is prefixed with the compose project (usually the dir name):
   docker volume ls | grep uploads
   docker run --rm -v ezkos_uploads:/data -v "$PWD":/backup alpine \
     tar czf /backup/uploads.tar.gz -C /data .
   scp backup.sql.gz uploads.tar.gz .env docker-compose.prod.yml \
     new-host:/opt/ezkos/
   ```

3. On the new host, start only Postgres, restore, then start the rest:

   ```bash
   cd /opt/ezkos
   docker compose -f docker-compose.prod.yml up -d db
   gunzip -c backup.sql.gz | docker compose -f docker-compose.prod.yml exec -T db \
     psql -U propman -d propman
   docker run --rm -v ezkos_uploads:/data -v "$PWD":/backup alpine \
     tar xzf /backup/uploads.tar.gz -C /data
   docker compose -f docker-compose.prod.yml up -d
   ```

   The dump already contains the `_prisma_migrations` table, so the API's
   `prisma migrate deploy` on boot is a no-op unless the dump predates a release.

4. Lower the DNS TTL a day ahead, then repoint the A record at the new host.
   Caddy/Let's Encrypt re-issues the certificate; Twilio's webhook URL does not
   change because it is domain-based.

5. Update `VPS_HOST` (and `VPS_USER`/`VPS_SSH_KEY` if they changed) in the GitHub
   secrets, then re-run **Build and Deploy** or run
   `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`
   on the new host. Keep the old VM around for a day or two as a fallback.

### Rollback

Every deploy pins image tags (commit SHA) in `.deploy.env`. To roll back, put
the previous tags there and restart:

```bash
nano /opt/ezkos/.deploy.env   # BACKEND_IMAGE / FRONTEND_IMAGE
docker compose -f docker-compose.prod.yml up -d
```

Schema migrations are forward-only; roll back the database from a backup if a
release included a destructive migration.

### Notes

- Run **one** API replica: the reminder cron and the in-memory WhatsApp
  conversation state assume a single process, and `prisma migrate deploy` is not
  safe to run concurrently.
- `DISABLE_CRON=1` turns the scheduler off (e.g. when running a separate worker).
- PG 16 data created by the dev stack is not migrated automatically — this stack
  starts with a fresh database.
