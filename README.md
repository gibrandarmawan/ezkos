# EZKos

WhatsApp-first property management for Indonesian kost operators.

- `backend/` — Express 5 + TypeScript + Prisma API (port 3000), Twilio WhatsApp webhook, reminder cron.
- `frontend/` — React + Vite + Tailwind manager dashboard (port 5173).

## Quick start

```bash
# database (stop Windows local PostgreSQL first — port conflict)
docker compose up -d

# API
cd backend
npm install
npm run dev            # http://localhost:3000

# dashboard
cd frontend
npm install
npm run dev            # http://localhost:5173
```

The dashboard dev server proxies `/api` and `/uploads` to `http://localhost:3000`,
so no CORS setup is needed locally. Set `VITE_API_URL` if the API lives elsewhere
(see `frontend/.env.example`).

The dashboard requires a login. Create the first account from `backend/`:

```bash
npm run user:create -- --email owner@ezkos.local --password rahasia123 \
  --name "Budi" --phone 6281234567890 --role OWNER
```

Then open http://localhost:5173/login. Set `JWT_SECRET` in `backend/.env` (any
long random string); the API warns at startup if it is missing.

For WhatsApp testing, expose the API with `ngrok http 3000` and put
`https://<ngrok-url>/webhook/whatsapp` in the Twilio sandbox settings.

Secrets live in `backend/.env` (see `backend/.env.example`).

## Deploy

Free tiers only, no credit card: the Express API runs as a **Neon Function**
(`neon.ts`) next to **Neon Postgres**, the dashboard is on **GitHub Pages**,
payment proofs go to **Cloudinary**, and cron is a scheduled **GitHub Actions**
workflow. Pushes to `main` run `neon deploy` and publish the SPA. See
[`deploy/README.md`](deploy/README.md) for setup and rollback.

```bash
neon deploy --env .env                    # deploy the API from the repo root
```
