# EZKos (folder/db still named `propman`)

WhatsApp-first property management API for Indonesian kost (boarding house) operators.
Roles: **owner** (WhatsApp reports), **manager** (web dashboard, planned), **tenant** (WhatsApp: payment proof, maintenance, reminders).

## Stack
Express 5 + TypeScript, Prisma 6 + Postgres 16 (Docker), Twilio WhatsApp, ngrok in dev.
Frontend: React 19 + Vite + Tailwind CSS (Vite proxy to the API in dev).
Planned: Cloudinary/S3 for uploads.

## Layout
- `backend/src/index.ts` — app entry, mounts routers, starts cron jobs, port 3000
- `frontend/src/` — React dashboard: `pages/` (dashboard, properties, units, tenants, leases, payments, maintenance, notifications), `components/`, `lib/api.ts`
- `backend/src/routes/*.ts` — users, properties, units, leases, payments, maintenance, notifications, reports, webhook
- `backend/src/lib/prisma.ts` — shared Prisma client (always import this, never `new PrismaClient()`)
- `backend/src/lib/env.ts` — loads dotenv; import this first so env-dependent clients initialise correctly
- `backend/src/lib/whatsapp.ts` — Twilio client, `normalizePhone`, `sendWhatsApp`
- `backend/src/lib/intent.ts` — keyword intent detection (tenant + owner/manager)
- `backend/src/lib/conversation.ts` — in-memory multi-step flow state (30 min TTL)
- `backend/src/lib/notifications.ts` — Notification queue + dispatcher (`flushDueNotifications`, `notifyStaff`)
- `backend/src/lib/reports.ts` — monthly report / vacant units / unpaid tenants queries + messages
- `backend/src/lib/storage.ts` — downloads Twilio media to `backend/uploads` (served at `/uploads`)
- `backend/src/jobs/reminders.ts` — node-cron rent reminders + notification dispatcher
- `backend/prisma/schema.prisma` — 8 models: User, Property, Unit, Lease, Payment, MaintenanceRequest, WaMessage, Notification

## Commands
```
docker compose up -d              # postgres :5432 (stop Windows local postgres first — port conflict)
cd backend && npm run dev         # nodemon + ts-node, :3000
cd frontend && npm run dev        # vite dashboard, :5173 (proxies /api + /uploads)
cd frontend && npm run build      # typecheck + production build
ngrok http 3000                   # paste <url>/webhook/whatsapp into Twilio sandbox
npx prisma migrate dev            # after schema edits
docker build -t ezkos-api ./backend    # production API image (migrates on start)
docker build -t ezkos-web ./frontend   # dashboard + nginx proxy image
```

## Deploy
- No credit card needed: free tiers only. `.github/workflows/ci.yml` — typecheck/build on push + PR.
- `.github/workflows/deploy.yml` — push to `main` (or manual): generates Prisma client for linux/arm64, runs `neon deploy` for the `ezkosapi` Function, then builds the SPA with `VITE_API_URL`/`VITE_BASE_PATH` for GitHub Pages.
- `.github/workflows/cron.yml` — scheduled (UTC): `POST /jobs/flush` every minute, `POST /jobs/reminders` at 01:00 UTC (08:00 WIB), both with `X-Cron-Secret`. Free for public repos.
- `neon.ts` — declares the `ezkosapi` Function, its secrets, and a custom esbuild bundler that ships Prisma's ARM query engine. `backend/src/function.ts` + `lib/fetch-adapter.ts` expose Express as a `fetch(request)` handler; `DISABLE_CRON=1`.
- Production services: Neon Functions (Express API) + Neon Postgres (`DATABASE_URL` injected), Cloudinary free (`CLOUDINARY_NAME`/`KEY`/`SECRET`) for payment proofs, GitHub Pages (dashboard). No VPS, no GCP, no Render. Local `docker-compose.yml` is dev Postgres only.
- `deploy/README.md` — Neon/Cloudinary/Pages setup, GitHub secrets and variables, first login, rollback.

## Endpoints
```
POST  GET /me                              /api/auth            (public login; all /api/* below require a Bearer token)
GET  POST                                  /api/users
GET  POST  GET/PUT/DELETE /:id             /api/properties
POST  PUT/DELETE /:id  GET /property/:pid  /api/units
GET                                        /api/units            (all units + property + active tenant)
GET  POST  GET/PUT /:id                    /api/leases
GET  POST  GET /tenant/:id  PUT /:id/verify /api/payments
GET  POST  GET/PUT /:id                    /api/maintenance
GET  POST /run-reminders                   /api/notifications
GET  /summary                              /api/reports          (dashboard metrics)
POST                                       /webhook/whatsapp
```

## Auth & authorization
- Dashboard login is email + password (`User.email` / `User.passwordHash`, scrypt) → HS256 JWT (`JWT_SECRET`, 12h by default). Only `OWNER`/`MANAGER` can sign in; tenants stay on WhatsApp.
- `middleware/auth.ts` (`requireAuth`) guards everything under `/api` except `/api/auth/*`; `/webhook/whatsapp` stays public for Twilio.
- Scoping in `lib/access.ts`: managers see everything, owners only properties where `ownerId` matches. Routes apply `ownerScope`/`propertyScope`/`canManageProperty`; `POST /run-reminders` is manager-only.
- First login: `npm run user:create -- --email … --password … --name … --phone … --role OWNER` (or `node dist/scripts/create-staff.js` in the container).
- Frontend: `lib/auth.tsx` stores the token in localStorage and guards routes; `lib/api.ts` attaches `Authorization: Bearer` and redirects to `/login` on 401.

## Domain rules
- Unit status is derived, not set by hand: lease create → `OCCUPIED`, lease end/terminate → `VACANT`, ticket create → `UNDER_MAINTENANCE`, ticket resolve → `OCCUPIED`.
- Payment flow: tenant sends proof photo on WhatsApp → `PENDING` → manager verifies → `VERIFIED`/`REJECTED` → tenant notified. Rejected means resubmit.
- Maintenance flow: `OPEN` → `IN_PROGRESS` → `RESOLVED`, tenant notified at each transition.
- Tenants can be self-registered via WhatsApp or entered by a manager — dedupe on `waPhone` before create.
- `Notification` is a scheduler table (`SCHEDULED`/`SENT`/`FAILED`); a cron/worker sends and stamps `sentAt`.
- `WaMessage` logs every message both directions with detected `intent`.

## Conventions
- One `Router()` per resource, mounted at `/api/<resource>`; webhook at `/webhook/whatsapp`.
- Every handler wraps in try/catch → `res.status(500).json({ error: 'Failed to ...' })`; 404 → `{ error: '<Model> not found' }`.
- Prisma: camelCase fields with `@map` to snake_case columns, `@@map` to plural tables, UUID string ids.
- Status values are enums (see schema), never free strings.
- WhatsApp replies in Bahasa Indonesia. Phone stored without `+` (e.g. `6281234567890`); `normalizePhone` strips `whatsapp:` and `+` from Twilio's `From`.
- Intent detection is keyword-based: `lib/intent.ts` (`bayar`/`transfer` → payment, `rusak`/`bocor`/`ac` → maintenance, `1`/`2`/`3` → menu, media attached → payment proof; owners/managers get `laporan`/`kosong`/`belum bayar`).
- Multi-step flows live in `lib/conversation.ts` (currently in-memory, one process). Tenant flows: payment proof photo, maintenance category → description.
- Out-of-band WhatsApp messages go through `Notification` → `flushDueNotifications` (cron every minute; also `POST /api/notifications/run-reminders`).
- Uploaded WhatsApp media is stored under `backend/uploads/` and served at `/uploads` (Twilio URLs expire). Set `PUBLIC_BASE_URL` for absolute URLs.
- Secrets in `backend/.env` (`DATABASE_URL`, `TWILIO_*`, `JWT_SECRET`, `PORT`, `CRON_TZ`, `REMINDER_DAYS_BEFORE`, `REMINDER_CRON`, `UPLOAD_DIR`, `PUBLIC_BASE_URL`) — never commit; see `backend/.env.example`.

## Known gaps / next up
1. AI intent detection — keyword matching in `lib/intent.ts` is still brittle; candidate: Claude API.
2. Multi-instance readiness — conversation state is in-process and cron runs inside the API process; move to Redis + a single worker/bull when scaling. Login throttling is also in-memory.
3. Proof storage — files live on local disk; migrate to Cloudinary/S3 and set `PUBLIC_BASE_URL`.
4. Utility billing, late fees, deposits, and the schema debt below are not implemented.
5. Schema debt: unique partial index for one `ACTIVE` lease per unit (race condition today), lease date-overlap validation, `entrySource` on User, prospect status, deposit tracking.
