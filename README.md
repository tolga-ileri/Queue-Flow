# QueueFlow

Enterprise queue management SaaS for clinics, barbers, notaries, and service offices.

## Quick Start

```bash
cp .env.example .env.local   # Configure Neon + Auth.js
npm install
npm run db:migrate           # Apply schema
npm run db:seed              # Load demo data
npm run dev
```

## Documentation

| Doc | Description |
|-----|-------------|
| [docs/DATABASE.md](docs/DATABASE.md) | Neon + Prisma schema, migrations, seed |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | App architecture (routes, features, realtime) |

## Stack

Next.js 15 · TypeScript · Neon PostgreSQL · Prisma · Auth.js · Socket.io · Tailwind · shadcn/ui

## Realtime

Queue updates use **Socket.io** (not Supabase). Run the custom server:

```bash
npm run dev    # Next.js + Socket.io on :3000
```

See [docs/REALTIME.md](docs/REALTIME.md) for events, rooms, and client usage.

## Database scripts

```bash
npm run db:migrate       # Dev migration
npm run db:seed          # Demo data
npm run db:studio        # Prisma Studio
npm run db:generate      # Regenerate client
```
