# EZKos (Propman)

Property/boarding-house management API. WhatsApp-first tenant flows (Indonesian).

## Stack
Express 5 + TypeScript, Prisma + Postgres, Twilio WhatsApp.

## Layout
- `backend/src/index.ts` — app entry, mounts routers
- `backend/src/routes/*.ts` — users, properties, units, leases, payments, maintenance, webhook
- `backend/src/lib/prisma.ts` — shared Prisma client (always import this, don't `new PrismaClient()`)
- `backend/prisma/schema.prisma` — models: User, Property, Unit, Lease, Payment, MaintenanceRequest, WaMessage, Notification

## Commands
```
docker compose up -d              # postgres on :5432
cd backend && npm run dev         # nodemon + ts-node, :3000
npx prisma migrate dev            # after schema edits
npx prisma generate
```

## Conventions
- Routes: `Router()` per resource, mounted at `/api/<resource>`; webhook at `/webhook/whatsapp`.
- Every handler wraps in try/catch → `res.status(500).json({ error: '...' })`; 404 → `{ error: '<Model> not found' }`.
- Prisma: camelCase fields with `@map` to snake_case columns, `@@map` to plural tables. UUID string ids.
- Status values are enums (see schema), not free strings.
- WhatsApp replies are in Bahasa Indonesia; intents detected by keyword in `routes/webhook.ts`.
- Secrets in `backend/.env` (`DATABASE_URL`, `TWILIO_*`) — never commit.
