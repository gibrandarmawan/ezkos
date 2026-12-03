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

Pushes to `main` build and publish both Docker images to GHCR, then SSH into a
VPS and run `docker compose up -d` (Postgres + API + nginx). See
[`deploy/README.md`](deploy/README.md) for server setup, GitHub secrets, TLS,
backups and rollback.

```bash
docker build -t ezkos-api ./backend       # API image
docker build -t ezkos-web ./frontend      # dashboard + nginx proxy
docker compose -f docker-compose.prod.yml up -d   # on the server
```
