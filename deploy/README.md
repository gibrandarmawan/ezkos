# Deploying EZKos (no credit card required)

Everything runs on free tiers that don't ask for payment details:

```
GitHub Actions ──▶ Neon Functions   (Express API, via neon.ts)
                ──▶ GitHub Pages    (dashboard)
                ──▶ scheduled jobs  (calls /jobs/*)

Neon Functions ──▶ Neon Postgres    (DATABASE_URL injected)
                ──▶ Cloudinary      (payment proofs)
```

The API is a Neon Function on the `production` branch. It gets a public HTTPS
URL, and Neon injects `DATABASE_URL` at runtime. `neon.ts` declares its secrets
and a custom esbuild bundler that ships Prisma's linux/arm64 query engine.

## Current deployment

- Project: `muddy-base-80469745` (org `org-bold-dew-36710506`)
- Branch: `production`
- Function: `ezkosapi`
- URL: `https://br-sweet-frost-bi08bg44-ezkosapi.compute.c-5.ap-southeast-1.aws.neon.tech/`

Get it again any time with:

```bash
neon functions get ezkosapi
```

`DATABASE_URL` and the other Neon variables live in the gitignored repo-root
`.env` (written by `neon init`). Never commit it.

## One-time setup

### Neon CLI and link

```bash
npm i -g neon@latest
neon login
neon init -y --agent opencode \
  --org-id org-bold-dew-36710506 --project-id muddy-base-80469745
```

This installs the Neon skills/MCP, writes `.neon`, `neon.ts`, and pulls the
branch env into the root `.env`.

### Database and first login

Migrations are applied once from your machine (the env var overrides
`backend/.env`):

```bash
cd backend
# DATABASE_URL from the repo-root .env; never paste it into chat
npx prisma migrate deploy
npm run user:create -- --email owner@ezkos.local --password '<strong-password>' \
  --name Owner --phone 6281234567890 --role OWNER
```

Managers can add more staff from **Penyewa & Pengguna → Tambah pengguna** in the
dashboard.

### Cloudinary

Create a free Cloudinary account and put `CLOUDINARY_NAME`, `CLOUDINARY_KEY`,
and `CLOUDINARY_SECRET` in the repo-root `.env`. Payment-proof images are
uploaded there because the Function filesystem is ephemeral.

### GitHub

Repository settings → **Pages** → Source: **GitHub Actions**.

Variables (Settings → Secrets and variables → Actions → **Variables**):

| Variable | Value |
| --- | --- |
| `NEON_PROJECT_ID` | `muddy-base-80469745` |
| `API_BASE_URL` | Function URL above, no trailing slash |

Secrets:

| Secret | Value |
| --- | --- |
| `NEON_API_KEY` | Neon console → API keys |
| `JWT_SECRET` | Random 32-byte hex; changing it signs everyone out |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER` | Twilio console |
| `CLOUDINARY_NAME`, `CLOUDINARY_KEY`, `CLOUDINARY_SECRET` | Cloudinary dashboard |
| `CRON_SECRET` | Random string shared with the deployed function |

Push to `main`: `deploy.yml` generates the Prisma client for linux/arm64, runs
`neon deploy`, then builds the SPA with `VITE_API_URL` set to the function URL
and publishes it to Pages.

`cron.yml` calls `POST /jobs/flush` every minute and `POST /jobs/reminders` at
01:00 UTC (08:00 Asia/Jakarta), both with `X-Cron-Secret`. The API runs with
`DISABLE_CRON=1`, so there is no duplicate in-process cron.

Point the Twilio WhatsApp sandbox webhook at `<function-url>/webhook/whatsapp`.

## Deploy manually

```bash
# from the repo root, with secrets already in .env
neon deploy --env .env
```

`neon deploy` does not apply database migrations — run `npx prisma migrate
deploy` from `backend/` when a release adds one.

## Notes

- `backend/src/function.ts` bridges Express into the `fetch(request)` handler
  Neon expects (`backend/src/lib/fetch-adapter.ts`).
- The custom bundler in `neon.ts` keeps `@prisma/client` external and ships its
  generated engine with the archive. Keep `binaryTargets` in `schema.prisma`
  in sync with the Functions runtime (`linux-arm64-openssl-3.0.x`).
- Conversation state in `lib/conversation.ts` is in-memory, so a restart drops
  in-progress WhatsApp flows. Next step: a DB table or Redis.
- API is public HTTPS; all `/api/*` routes still require the staff JWT, and
  `/jobs/*` requires `X-Cron-Secret`.
