# QueueFlow Architecture

Production-grade SaaS architecture for real-time queue management.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 App Router |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Backend | Supabase (Auth, Postgres, Realtime) |
| State | Zustand + Immer (client), Server Actions (mutations) |
| Validation | Zod |
| PWA | Web App Manifest |

---

## Folder Architecture

```
queueflow/
├── public/                          # Static assets, PWA manifest
├── supabase/
│   └── migrations/                  # Versioned SQL migrations
├── docs/
│   └── ARCHITECTURE.md              # This document
├── src/
│   ├── app/                         # Next.js App Router (routes only)
│   │   ├── (marketing)/             # Public marketing pages
│   │   ├── (dashboard)/             # Authenticated app shell
│   │   ├── (auth)/                  # Login, signup (add when building auth UI)
│   │   ├── (public-queue)/          # Guest join flow (add when building)
│   │   ├── auth/callback/           # OAuth / magic-link callback
│   │   ├── api/                     # Route handlers (webhooks, etc.)
│   │   ├── layout.tsx               # Root layout + providers
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                      # shadcn/ui primitives (Button, Dialog, …)
│   │   ├── layout/                  # Shells: dashboard, marketing, queue display
│   │   ├── providers/               # Theme, query, context providers
│   │   └── shared/                  # Cross-feature UI (theme toggle, empty states)
│   ├── config/                      # App-wide constants (nav, routes)
│   ├── features/                    # Feature modules (domain-driven)
│   │   ├── auth/
│   │   │   ├── actions/             # Server actions
│   │   │   ├── components/          # Auth-specific UI
│   │   │   ├── hooks/
│   │   │   └── types/
│   │   ├── queues/
│   │   │   ├── actions/             # Queue CRUD, call-next, status updates
│   │   │   ├── components/          # Queue board, entry cards, guest view
│   │   │   ├── hooks/               # useQueueRealtime
│   │   │   ├── lib/                 # Mappers, domain helpers
│   │   │   ├── stores/              # Zustand queue store
│   │   │   └── types/
│   │   ├── analytics/               # (future) Reports, charts
│   │   └── billing/                 # (future) Stripe integration
│   ├── hooks/                       # Shared React hooks
│   ├── lib/
│   │   ├── supabase/                # Browser, server, middleware, admin clients
│   │   ├── realtime/                # Channel manager, merge strategies
│   │   ├── services/                # Server-side domain services
│   │   ├── env.ts                   # Zod-validated environment
│   │   └── utils.ts
│   ├── types/                       # Generated DB types + shared API types
│   └── middleware.ts                # Auth gate + session refresh
```

### Design Principles

1. **Routes stay thin** — `app/` contains layouts and page entry points only. Business logic lives in `features/`.
2. **Feature colocation** — Each domain owns its actions, components, hooks, types, and stores.
3. **Shared vs. feature** — Reusable UI in `components/`; domain-specific UI in `features/*/components/`.
4. **Server boundary** — Mutations via Server Actions; reads via Server Components or actions; realtime via client hooks.

---

## Route Structure

| Route Group | Path | Purpose | Auth |
|-------------|------|---------|------|
| `(marketing)` | `/` | Landing page | Public |
| `(marketing)` | `/pricing` | Pricing | Public |
| `(auth)` | `/login` | Sign in | Public |
| `(auth)` | `/signup` | Registration | Public |
| `(dashboard)` | `/dashboard` | Org overview | Required |
| `(dashboard)` | `/queues` | Queue list | Required |
| `(dashboard)` | `/queues/[queueId]` | Queue operator board | Required |
| `(dashboard)` | `/analytics` | Metrics & reports | Required |
| `(dashboard)` | `/settings` | Org settings | Required |
| `(dashboard)` | `/settings/team` | Member management | Required |
| `(dashboard)` | `/settings/billing` | Subscription | Required |
| `(public-queue)` | `/join/[queueSlug]` | Guest join & status | Public |
| `auth` | `/auth/callback` | Supabase OAuth callback | — |
| `api` | `/api/webhooks/stripe` | Billing webhooks | Server secret |

Route groups `(marketing)`, `(dashboard)`, etc. do not affect URLs — they organize layouts and middleware scope.

---

## Component Organization

```
components/
├── ui/           → Atomic design system (shadcn). No business logic.
├── layout/       → App shells, nav, sidebar, page headers
├── providers/    → React context wrappers (theme, org context)
└── shared/       → Used by 2+ features (ThemeToggle, LoadingSpinner)

features/queues/components/
├── queue-board.tsx        → Operator view of entries
├── queue-entry-row.tsx    → Single entry with actions
├── guest-status-card.tsx  → Public guest position display
└── queue-status-badge.tsx → Status indicator
```

**Rules:**
- `components/ui/*` — never import from `features/`
- Feature components may import from `components/ui`, `components/shared`, `lib/`
- Pages import feature components, not raw Supabase clients

---

## lib/services Structure

Server-side services encapsulate multi-step operations and admin-only logic:

```
lib/services/
├── organization-service.ts   # Org CRUD, member invites, role checks
├── queue-service.ts          # Queue lifecycle, position assignment
└── analytics-service.ts      # Aggregations (uses admin client)
```

**When to use what:**

| Pattern | Use Case |
|---------|----------|
| Server Action (`features/*/actions/`) | Single-request mutations from UI forms |
| Service (`lib/services/`) | Multi-table transactions, webhooks, cron |
| Server Component + Supabase | Initial page data (SSR) |
| Admin client | Bypass RLS for system tasks only |

---

## Realtime Architecture

```mermaid
flowchart TB
    subgraph Client
        Page[Server Component] -->|initial data| Hook[useQueueRealtime]
        Hook --> Store[Zustand Queue Store]
        Hook --> CM[Channel Manager]
        CM -->|subscribe| SB_RT[Supabase Realtime]
        Action[Server Action] -->|mutation| SB_API[Supabase REST]
        SB_API -->|postgres_changes| SB_RT
        SB_RT -->|payload| CM
        CM -->|merge| Store
    end

    subgraph Database
        SB_API --> PG[(PostgreSQL)]
        PG -->|WAL| SB_RT
    end
```

### Key Components

1. **`RealtimeChannelManager`** — Singleton with ref-counting. Prevents duplicate subscriptions when React Strict Mode remounts or multiple components subscribe to the same queue.

2. **`queue-sync.ts`** — Pure merge functions for INSERT/UPDATE/DELETE payloads. Keeps store logic testable.

3. **`useQueueRealtime`** — Hydrates store from SSR data, subscribes on mount, resets on unmount.

### Realtime Safety Rules

- **Skip conflicting updates** — While a mutation is pending (`pendingMutations` set), ignore realtime UPDATE for that entry until server confirms.
- **Optimistic UI** — Apply local patch immediately; reconcile or rollback on server response.
- **Idempotent merge** — INSERT ignores duplicates; UPDATE replaces by ID; DELETE filters by ID.
- **Channel scope** — One channel per queue: `queue:{queueId}` with filter `queue_id=eq.{id}`.
- **Publication** — Only `queue_entries` and `queues` are in `supabase_realtime` publication.

---

## Queue State Management Strategy

```
┌─────────────────────────────────────────────────────────┐
│                    Data Flow                             │
├─────────────────────────────────────────────────────────┤
│  SSR (Server Component)                                  │
│    └─ fetch queue + entries via Server Action/Supabase   │
│                                                          │
│  Client Hydration                                        │
│    └─ useQueueRealtime({ initialQueue, initialEntries }) │
│                                                          │
│  User Action (e.g. "Call Next")                          │
│    1. optimisticUpdateEntry(id, { status: 'called' })    │
│    2. callNextEntry() server action                      │
│    3. reconcileEntry(serverEntry) or rollback            │
│                                                          │
│  Realtime Event (other operator / guest join)            │
│    └─ applyRealtimePayload() if not pending              │
└─────────────────────────────────────────────────────────┘
```

**Store selectors** (derived state, no duplication):
- `selectWaitingEntries` — entries with status `waiting`
- `selectActiveEntry` — currently called/serving
- `selectQueuePosition(guestToken)` — guest's position and wait count

**Why Zustand + Immer (not React Query alone):**
- Realtime streams are push-based; a normalized client store merges patches efficiently.
- Selectors prevent unnecessary re-renders on large queues.
- Server Actions remain the source of truth for mutations.

---

## Database Architecture Strategy

### Multi-Tenancy Model

**Organization-scoped tenancy** — All data belongs to an `organization`. Users link via `organization_members` with roles.

```
organizations
    ├── organization_members (user_id, role)
    ├── queues
    │     ├── queue_entries
    │     └── queue_events (audit log)
    └── settings (jsonb)
```

### Enums

| Enum | Values |
|------|--------|
| `organization_role` | owner, admin, operator, viewer |
| `queue_status` | draft, active, paused, closed |
| `queue_entry_status` | waiting, called, serving, completed, no_show, cancelled |
| `subscription_tier` | free, pro, enterprise |

### RLS Strategy

- **Default deny** — RLS enabled on all public tables.
- **Helper functions** — `is_org_member()`, `get_org_role()`, `can_manage_queue()` as `SECURITY DEFINER` with fixed `search_path`.
- **Guest access** — Public SELECT on `queue_entries` when parent queue is `active` (no auth required for join flow).
- **Staff mutations** — INSERT/UPDATE/DELETE require `can_manage_queue()`.
- **Never use `user_metadata` in policies** — Authorization via `organization_members` table only.

### Indexing

- Foreign keys indexed (`organization_id`, `queue_id`, `user_id`)
- Composite index on `(queue_id, status)` for active entry queries
- `(queue_id, created_at DESC)` on events for analytics

### Migrations

- All schema changes via `supabase migration new <name>`
- Regenerate types: `npm run db:types`
- Never edit applied migrations in production

---

## Naming Conventions

| Context | Convention | Example |
|---------|------------|---------|
| Files (components) | kebab-case | `queue-entry-row.tsx` |
| Files (utilities) | kebab-case | `channel-manager.ts` |
| React components | PascalCase | `QueueEntryRow` |
| Functions / hooks | camelCase | `useQueueRealtime` |
| Server actions | camelCase verb | `callNextEntry` |
| Types / interfaces | PascalCase | `QueueEntry` |
| DB columns | snake_case | `queue_id` |
| TS domain fields | camelCase | `queueId` (mapped at boundary) |
| Env vars | SCREAMING_SNAKE | `NEXT_PUBLIC_SUPABASE_URL` |
| Route params | camelCase in code | `[queueId]` |
| Realtime channels | colon-separated | `queue:{uuid}` |
| Zustand stores | `use{Domain}Store` | `useQueueStore` |

### Mapper Pattern

Database rows (snake_case) map to domain types (camelCase) in `features/*/lib/mappers.ts`. Never leak DB shape into components.

---

## Scalable SaaS Structure

### Phase 1 (Current)
- Auth + org creation
- Queue CRUD + operator board
- Guest join via slug
- Realtime entry sync

### Phase 2
- Team invites + RBAC enforcement in UI
- Analytics dashboard (materialized views or edge functions)
- Stripe billing (`subscription_tier` already in schema)

### Phase 3
- Multiple queues per location
- SMS/push notifications (Supabase Edge Functions)
- API keys for external integrations
- Audit export

### Horizontal Scaling Considerations

- **Realtime** — Channel-per-queue scales to thousands of concurrent queues; use org-level channels for dashboard list views.
- **Postgres** — Partition `queue_events` by month at scale; archive completed entries.
- **Edge** — Static marketing on CDN; dashboard SSR on Vercel/Node region close to Supabase.
- **Rate limiting** — Guest join endpoint rate-limited via middleware or Supabase Edge Function.

---

## Environment Setup

Copy `.env.example` to `.env.local` and fill values:

```bash
cp .env.example .env.local
```

Required variables are validated at runtime by `src/lib/env.ts` (Zod). Server-only keys (`SUPABASE_SERVICE_ROLE_KEY`) must never use the `NEXT_PUBLIC_` prefix.

---

## Development Commands

```bash
npm install
npm run dev          # Start Next.js (Turbopack)
npm run typecheck    # Strict TypeScript
npm run lint         # ESLint
npm run format       # Prettier
supabase start       # Local Supabase stack
npm run db:types     # Regenerate database.types.ts
```

---

## Adding a New Feature

1. Create `src/features/{name}/` with `types/`, `actions/`, `components/`, `hooks/` as needed.
2. Add routes under appropriate `app/` route group.
3. Add navigation entry in `src/config/navigation.ts` if dashboard-visible.
4. Add migration if new tables/columns required.
5. Enable RLS + policies before exposing tables.
6. Add to Realtime publication only if live sync required.
