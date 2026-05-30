# QueueFlow Database — Neon PostgreSQL + Prisma

Production database architecture for QueueFlow queue management SaaS.

## Stack

| Component | Technology |
|-----------|------------|
| Database | [Neon](https://neon.tech) serverless PostgreSQL |
| ORM | [Prisma](https://www.prisma.io) |
| Auth storage | Auth.js Prisma adapter models |
| Realtime | Socket.io (reads/writes via Prisma services) |

## Schema overview

```
Business (tenant)
├── BusinessMember (User + role)
├── Branch (location, geofence)
│   ├── BranchStaff
│   └── Queue (service line config)
│       ├── QueueSession (daily/active session)
│       │   └── QueueTicket (customer ticket)
│       │       └── TicketHistory (status audit)
│       └── QrCode (QR join codes)
├── Notification
└── AnalyticsEvent
```

## Setup

### 1. Create a Neon project

1. Sign up at [neon.tech](https://neon.tech)
2. Create a project and database
3. Copy both connection strings from the Neon dashboard:
   - **Pooled** → `DATABASE_URL` (app runtime)
   - **Direct** → `DIRECT_URL` (migrations)

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in:

```env
DATABASE_URL=postgresql://...@ep-xxx-pooler....neon.tech/neondb?sslmode=require
DIRECT_URL=postgresql://...@ep-xxx....neon.tech/neondb?sslmode=require
AUTH_SECRET=   # openssl rand -base64 32
```

### 3. Install dependencies

```bash
npm install
```

### 4. Run migrations

**Development** (creates migration files):

```bash
npm run db:migrate
# Enter migration name when prompted, e.g. "init"
```

**Production / CI**:

```bash
npm run db:migrate:deploy
```

**Quick prototype** (no migration files):

```bash
npm run db:push
```

### 5. Seed demo data

```bash
npm run db:seed
```

Demo logins (password: `QueueFlow2025!`):

| Email | Role |
|-------|------|
| `owner@queueflow.demo` | Owner — Sunrise Clinic |
| `manager@sunrise-clinic.demo` | Manager — clinic branches |
| `staff@classic-cuts.demo` | Staff — barbershop |
| `admin@city-notary.demo` | Admin — notary office |

## NPM scripts

| Script | Description |
|--------|-------------|
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:migrate` | Create & apply dev migration |
| `npm run db:migrate:deploy` | Apply migrations in production |
| `npm run db:push` | Push schema without migration files |
| `npm run db:seed` | Seed realistic demo data |
| `npm run db:studio` | Open Prisma Studio GUI |
| `npm run db:reset` | Reset DB, migrate, and seed |

## Code usage

### Prisma client (singleton)

```typescript
import { prisma } from "@/lib/db";
```

### Domain services

```typescript
import { joinQueue, getQueueBoard, callNextTicket } from "@/lib/services/queue-service";
import { getSessionContext } from "@/lib/services/business-service";
```

### Helpers

```typescript
import {
  notDeleted,
  isWithinGeofence,
  estimateWaitMinutes,
  ACTIVE_TICKET_STATUSES,
} from "@/lib/db/helpers";
```

## Enums

| Enum | Values |
|------|--------|
| `BusinessRole` | OWNER, ADMIN, MANAGER, STAFF, VIEWER |
| `BranchStatus` | ACTIVE, INACTIVE, MAINTENANCE, CLOSED |
| `QueueStatus` | DRAFT, OPEN, PAUSED, CLOSED |
| `QueueSessionStatus` | ACTIVE, PAUSED, CLOSED |
| `TicketStatus` | WAITING, CALLED, SERVING, COMPLETED, NO_SHOW, CANCELLED, SKIPPED |
| `NotificationType` | SMS, EMAIL, PUSH, IN_APP |
| `NotificationStatus` | PENDING, QUEUED, SENT, DELIVERED, FAILED, READ |
| `JoinMethod` | QR, LINK, STAFF, WALK_IN |

## Performance indexes

Key indexes for realtime and dashboard queries:

| Table | Index | Purpose |
|-------|-------|---------|
| `queue_tickets` | `(session_id, status, position)` | Live queue board |
| `queue_tickets` | `(guest_token)` | Guest status lookup |
| `queue_tickets` | `(queue_id, status, position)` | Queue-wide live view |
| `queue_sessions` | `(queue_id, status)` | Active session lookup |
| `ticket_history` | `(ticket_id, created_at DESC)` | Ticket audit trail |
| `analytics_events` | `(business_id, occurred_at DESC)` | Analytics dashboards |
| `notifications` | `(status, created_at)` | Notification queue worker |

## Production flows

### Customer joins via QR

1. Scan QR → resolve `QrCode` by `code`
2. `joinQueue()` validates geofence, capacity, active session
3. Atomic transaction: increment ticket number, create ticket + history + analytics event
4. Socket.io broadcasts `ticket:joined` to room `queue:{queueId}`

### Staff calls next

1. `callNextTicket(queueId, actorId)`
2. Finds lowest-position `WAITING` ticket
3. Updates to `CALLED`, writes history + analytics
4. Creates `Notification` (SMS/push) for customer
5. Socket.io broadcasts `ticket:called`

### Soft delete

All tenant entities use `deletedAt`. Always filter with:

```typescript
where: { ...notDeleted() }
```

## Neon notes

- Use **pooled** `DATABASE_URL` in Next.js serverless/edge runtime
- Use **direct** `DIRECT_URL` only for `prisma migrate`
- Enable `?sslmode=require` on all connection strings
- For high concurrency, consider Neon's connection pooler settings in dashboard

## Regenerating client after schema changes

```bash
# Edit prisma/schema.prisma, then:
npm run db:migrate    # dev
npm run db:generate   # auto-runs on build
```
