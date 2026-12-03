# EZKos — Project Context for Claude Code

## What is EZKos?

EZKos is a **WhatsApp-first property management system** built for Indonesian kost (boarding house) operators. It allows property owners to manage their units, tenants, payments, and maintenance requests — primarily through WhatsApp chatbots rather than a web portal, for convenience and adoption.

The system serves three user roles:
- **Owner** — interacts via WhatsApp chatbot to get reports, revenue summaries, and occupancy status
- **Manager** — uses a web dashboard to manage properties, tenants, leases, and verify payments
- **Tenant** — interacts via WhatsApp to submit payment proof (photo), request maintenance, and receive reminders

---

## Business Processes (from DFD)

### P1 — Room & Property Management
Owner/manager creates and manages properties and units. Each unit has a status: `VACANT`, `OCCUPIED`, or `UNDER_MAINTENANCE`. Unit status updates automatically based on lease creation and maintenance tickets.

### P2 — Tenant & Lease Management
Tenant registration has **two entry points**:
1. Tenant self-registers via WhatsApp chatbot
2. Owner/manager manually registers tenant via web dashboard

Flow: Register tenant identity → Check room availability → Create lease record (with owner/manager approval) → Update room status to OCCUPIED.

Known edge cases to handle:
- Race condition: two leases created for same room simultaneously (fix: unique partial index on active leases per unit)
- Duplicate tenant registration (self + manual) — check by `waPhone` before creating
- Lease created without owner approval — need role-based permission: managers may not need approval for standard leases
- Room should only flip to OCCUPIED after deposit/first payment is confirmed (not just lease signing)
- Lease overlap during transition period — validate `startDate` of new lease against `endDate` of previous
- Tenant registered but never gets a lease — consider a "prospect" status
- WhatsApp number reuse — recycled SIMs could link new tenant to old tenant record

### P3 — Payment Processing
Tenant sends payment proof photo via WhatsApp → system logs it with status `PENDING` → manager verifies on dashboard → status updated to `VERIFIED` or `REJECTED` → tenant notified via WhatsApp.

If rejected, tenant must resubmit (loop back to proof submission).

### P4 — Maintenance Management
Tenant reports issue via WhatsApp (category + description) → ticket created with status `OPEN` → unit status → `UNDER_MAINTENANCE` → manager notified → manager updates ticket → `IN_PROGRESS` → `RESOLVED` → tenant notified → unit status reverts to `OCCUPIED`.

### P5 — Reporting & Analytics
Aggregates data from all four data stores (D1–D4) to generate monthly revenue and occupancy reports delivered to owner via WhatsApp chatbot.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express + TypeScript |
| ORM | Prisma 6 |
| Database | PostgreSQL 16 (Docker) |
| WhatsApp | Twilio WhatsApp API |
| Tunnel (dev) | ngrok |
| Frontend (planned) | React + Tailwind CSS |
| File storage (planned) | Cloudinary or AWS S3 |

---

## Current Project Structure

```
propman/                        ← project root (to be renamed ezkos)
├── docker-compose.yml          ← runs PostgreSQL 16 on port 5432
├── .env                        ← Docker env vars only
└── backend/
    ├── .env                    ← DATABASE_URL + Twilio credentials
    ├── prisma/
    │   └── schema.prisma       ← all 8 models defined here
    └── src/
        ├── index.ts            ← Express server, port 3000
        ├── lib/
        │   └── prisma.ts       ← shared PrismaClient instance
        └── routes/
            ├── users.ts        ← GET /, POST /
            ├── properties.ts   ← GET /, GET /:id, POST /, PUT /:id, DELETE /:id
            ├── units.ts        ← GET /property/:propertyId, POST /, PUT /:id, DELETE /:id
            ├── leases.ts       ← GET /, GET /:id, POST /, PUT /:id (auto-updates unit status)
            ├── payments.ts     ← GET /, GET /tenant/:tenantId, POST /, PUT /:id/verify
            ├── maintenance.ts  ← GET /, GET /:id, POST /, PUT /:id (auto-updates unit status)
            └── webhook.ts      ← Twilio WhatsApp webhook handler
```

---

## Database Schema (Prisma)

### Models

**User** — single table for all roles (OWNER, MANAGER, TENANT). `waPhone` is used to match incoming WhatsApp messages to user records. Phone stored without `+` prefix (e.g. `6281234567890`).

**Property** — belongs to an owner (User). Has many Units.

**Unit** — belongs to a Property. Has status enum: `VACANT | OCCUPIED | UNDER_MAINTENANCE`. Has rent amount.

**Lease** — links a Unit to a Tenant (User). Has `startDate`, `endDate`, `monthlyRent`, and status: `ACTIVE | EXPIRED | TERMINATED`. Creating a lease auto-sets unit to OCCUPIED. Terminating auto-sets unit back to VACANT.

**Payment** — linked to a Lease and Tenant. Tracks `amount`, `dueDate`, `status` (PENDING | VERIFIED | REJECTED), `proofUrl` (file stored in S3/Cloudinary), and `paidAt`.

**MaintenanceRequest** — linked to a Unit and Tenant. Has `category`, `description`, `priority` (LOW | MEDIUM | URGENT), `status` (OPEN | IN_PROGRESS | RESOLVED), `createdAt`, `resolvedAt`. Creating a ticket auto-sets unit to UNDER_MAINTENANCE. Resolving auto-sets unit back to OCCUPIED.

**WaMessage** — logs every WhatsApp message in and out. Stores `direction` (IN | OUT), `content`, `mediaUrl`, `intent` (e.g. `payment_proof`, `maintenance_request`, `unknown`).

**Notification** — scheduler table. Stores `type`, `message`, `status` (SCHEDULED | SENT | FAILED), `scheduledAt`, `sentAt`. Cron jobs write here; a worker fires the WhatsApp message.

---

## WhatsApp Webhook Logic (current)

File: `src/routes/webhook.ts`

- Receives POST from Twilio when a message comes in
- Parses `From` field: strips `whatsapp:` prefix and `+` sign to get `waPhone`
- Looks up user by `waPhone` in DB — if not found, replies with registration message
- Logs incoming message to `WaMessage` table
- Detects intent via `detectIntent()` function (keyword-based):
  - Keywords: `bayar`, `payment`, `transfer` → `payment_proof`
  - Keywords: `rusak`, `bocor`, `ac`, `maintenance`, `kerusakan` → `maintenance`
  - Exact `1`, `2`, `3` → menu selections
  - Anything else → `unknown` → sends numbered menu
- If `NumMedia > 0` (image attached) → auto-treats as `payment_proof`
- Responds with TwiML XML

### Known limitations of current intent detection:
- Keyword-only — not NLP-based (planned upgrade: Claude API for natural language understanding)
- No conversation state — bot doesn't remember previous message in a thread
- Maintenance description is stored as-is from the message body (no structured follow-up questions yet)

---

## API Endpoints (all tested and working)

```
POST   /api/users                    create user (any role)
GET    /api/users                    list all users

POST   /api/properties               create property
GET    /api/properties               list all properties (with units + owner)
GET    /api/properties/:id           get single property
PUT    /api/properties/:id           update property
DELETE /api/properties/:id           delete property

GET    /api/units/property/:propId   list units for a property (with active lease + tenant)
POST   /api/units                    create unit
PUT    /api/units/:id                update unit
DELETE /api/units/:id                delete unit

GET    /api/leases                   list all leases
GET    /api/leases/:id               get single lease (with payments)
POST   /api/leases                   create lease (auto: unit → OCCUPIED)
PUT    /api/leases/:id               update lease status (auto: unit → VACANT if ended)

GET    /api/payments                 list all payments
GET    /api/payments/tenant/:id      list payments by tenant
POST   /api/payments                 create payment record
PUT    /api/payments/:id/verify      verify or reject payment proof

GET    /api/maintenance              list all tickets
GET    /api/maintenance/:id          get single ticket
POST   /api/maintenance              create ticket (auto: unit → UNDER_MAINTENANCE)
PUT    /api/maintenance/:id          update ticket status (auto: unit → OCCUPIED if resolved)

POST   /webhook/whatsapp             Twilio webhook handler
```

---

## Environment Variables (backend/.env)

```
DATABASE_URL="postgresql://propman:localpass@localhost:5432/propman_dev"
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
PORT=3000
```

---

## How to Run Locally

> **Important:** Stop Windows local PostgreSQL service (`services.msc`) before starting Docker, otherwise port 5432 conflicts and Prisma authentication fails.

```bash
# Terminal 1 — start database
cd propman
docker start propman_db     # or: docker compose up -d

# Terminal 2 — start API server
cd propman/backend
npm run dev                 # nodemon + ts-node, hot reload

# Terminal 3 — expose to internet for WhatsApp webhook
ngrok http 3000             # copy URL → paste into Twilio sandbox settings
```

Then update Twilio sandbox webhook URL to:
```
https://<ngrok-url>/webhook/whatsapp
```

---

## What's Done ✅

- [x] System architecture designed (3 user roles, WhatsApp-first)
- [x] Context diagrams and DFD (Level 0, Level 1 for P2 and P4)
- [x] Database schema designed (8 tables, all enums, relationships)
- [x] Docker + PostgreSQL running locally
- [x] Prisma 6 migrations applied — all tables live
- [x] Express API with all 6 route files
- [x] All API endpoints tested via Postman (users, properties, units, leases, payments, maintenance)
- [x] Unit status auto-updates on lease create/terminate and maintenance create/resolve
- [x] Twilio WhatsApp webhook handler working
- [x] Intent detection (keyword-based)
- [x] Tenant registration check via waPhone
- [x] Payment proof receipt (image URL saved)
- [x] Maintenance request creation from WhatsApp
- [x] WaMessage logging (in + out)

---

## What's Next 🔲

### Immediate priorities:
1. **Notification scheduler** — cron job that checks for upcoming due dates and sends WhatsApp reminders to tenants (use `node-cron` or `bull` queue). Writes to `Notification` table.
2. **Owner WhatsApp chatbot** — handle owner-side queries: "laporan bulan ini", "unit mana yang kosong", "siapa yang belum bayar". Currently no owner-specific intent handling exists in webhook.ts.
3. **Payment proof file upload** — currently `proofUrl` is just the Twilio media URL. Need to download and re-upload to Cloudinary/S3 for permanent storage (Twilio media URLs expire).
4. **Conversation state** — bot currently has no memory of previous message. Need session/state management (Redis or in-memory store) to handle multi-step flows like maintenance follow-up questions.

### Medium term:
5. **Manager web dashboard (React)** — pages for: property list, unit grid, tenant list, payment verification queue, maintenance ticket board.
6. **AI-powered intent detection** — replace keyword matching with Claude API call to classify tenant messages naturally.
7. **Utility billing** — electricity/water billed separately per month (not in current schema).
8. **Late payment fees** — automatic fee calculation and notification if rent is overdue by X days.
9. **Security deposit tracking** — deposit collection at move-in, refund at move-out.

### Schema changes needed before production:
- Add `entrySource` field to User (SELF_REGISTERED | MANAGER_ENTERED)
- Add unique partial index on Lease: only one ACTIVE lease per unit at a time
- Consider `status: PROSPECT` on User for tenants registered but not yet leased
- Add `depositAmount` and `depositStatus` fields (possibly a new Deposit model)
- Add `utilityBillings` model for water/electricity tracking

---

## Naming Note

The prototype folder is named `propman` but the actual product name is **EZKos**. When setting up production or a fresh environment, rename accordingly.

---

## Business Model

Targeting Indonesian kost operators. Pricing model under consideration:
- Per-unit SaaS: Rp 5,000–10,000/unit/month
- Package tiers: Rp 300k (up to 20 units), Rp 500k (up to 50 units), Rp 1jt (up to 150 units)

Estimated infrastructure cost at 100 units: ~Rp 250k/month (hosting + WhatsApp Business + Twilio usage).
