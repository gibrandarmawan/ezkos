# EZKos (folder/db still named `propman`)

WhatsApp-first property management API for Indonesian kost (boarding house) operators.
Roles: **owner** (WhatsApp reports), **manager** (web dashboard, planned), **tenant** (WhatsApp: payment proof, maintenance, reminders).

## Stack
Express 5 + TypeScript, Prisma 6 + Postgres 16 (Docker), Twilio WhatsApp, ngrok in dev.
Planned: React + Tailwind dashboard, Cloudinary/S3 for uploads.

## Layout
- `backend/src/index.ts` — app entry, mounts routers, port 3000
- `backend/src/routes/*.ts` — users, properties, units, leases, payments, maintenance, webhook
- `backend/src/lib/prisma.ts` — shared Prisma client (always import this, never `new PrismaClient()`)
- `backend/prisma/schema.prisma` — 8 models: User, Property, Unit, Lease, Payment, MaintenanceRequest, WaMessage, Notification

## Commands
```
docker compose up -d              # postgres :5432 (stop Windows local postgres first — port conflict)
cd backend && npm run dev         # nodemon + ts-node, :3000
ngrok http 3000                   # paste <url>/webhook/whatsapp into Twilio sandbox
npx prisma migrate dev            # after schema edits
```

## Endpoints
```
GET  POST                                  /api/users
GET  POST  GET/PUT/DELETE /:id             /api/properties
POST  PUT/DELETE /:id  GET /property/:pid  /api/units
GET  POST  GET/PUT /:id                    /api/leases
GET  POST  GET /tenant/:id  PUT /:id/verify /api/payments
GET  POST  GET/PUT /:id                    /api/maintenance
POST                                       /webhook/whatsapp
```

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
- WhatsApp replies in Bahasa Indonesia. Phone stored without `+` (e.g. `6281234567890`); webhook strips `whatsapp:` and `+` from Twilio's `From`.
- Intent detection in `routes/webhook.ts` is keyword-based (`bayar`/`transfer` → payment, `rusak`/`bocor`/`ac` → maintenance, `1`/`2`/`3` → menu, media attached → payment proof). No conversation state.
- Secrets in `backend/.env` (`DATABASE_URL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER`, `PORT`) — never commit.

## Known gaps / next up
1. Notification scheduler — cron for rent due reminders (`node-cron` or bull).
2. Owner chatbot intents ("laporan bulan ini", "unit mana yang kosong", "siapa belum bayar") — none exist yet.
3. `proofUrl` currently holds the Twilio media URL, which expires — re-upload to Cloudinary/S3.
4. No conversation state for multi-step flows; no NLP intent (candidate: Claude API).
5. Reporting/analytics (monthly revenue, occupancy) not implemented.
6. Schema debt: unique partial index for one `ACTIVE` lease per unit (race condition today), lease date-overlap validation, `entrySource` on User, prospect status, deposit tracking, utility billing, late fees.
