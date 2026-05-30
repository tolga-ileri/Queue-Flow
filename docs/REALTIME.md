# QueueFlow Realtime Engine (Socket.io)

Live queue updates are persisted in **Neon PostgreSQL via Prisma**, then broadcast through **Socket.io** rooms.

## Architecture

```
Server Action / API
    │
    ▼
Prisma (source of truth)
    │
    ▼
broadcast.ts ──emit──▶ Socket.io room `session:{sessionId}`
    │
    ▼
Connected clients (staff board + guest status)
    │
    ▼
queue-sync.ts ──▶ Zustand queue store
```

## Room model

One room per **active queue session**:

```
session:{sessionId}
```

All staff operator boards and guest ticket views for the same session share one room.

## Events (server → client)

| Event | Trigger |
|-------|---------|
| `queue:joined` | Customer joins queue |
| `queue:updated` | Full snapshot (subscribe / reconnect) |
| `queue:ticket-called` | Staff calls next |
| `queue:ticket-completed` | Ticket marked complete |
| `queue:ticket-cancelled` | Ticket cancelled / no-show |
| `queue:paused` | Session paused |
| `queue:resumed` | Session resumed |
| `queue:position-changed` | Wait times / positions recalculated |

## Client → server

| Event | Purpose |
|-------|---------|
| `queue:subscribe` | Join room + receive snapshot ack |
| `queue:unsubscribe` | Leave room |
| `queue:request-sync` | Request fresh snapshot (reconnect) |

## Running locally

Socket.io requires the **custom HTTP server** (not `next dev` alone):

```bash
npm run dev    # runs server.ts — Next.js + Socket.io on :3000
```

## Client usage

```tsx
import { useQueueRealtime } from "@/features/queues/hooks/use-queue-realtime";
import { QueueConnectionIndicator } from "@/features/queues/components/connection-indicator";
import { useCallNext } from "@/features/queues/hooks/use-call-next";

function QueueBoard({ queueId, sessionId, initial }) {
  const state = useQueueRealtime({
    queueId,
    sessionId,
    initialQueue: initial.queue,
    initialSession: initial.session,
    initialTickets: initial.tickets,
  });

  const { callNext, isPending } = useCallNext({ queueId });

  return (
    <>
      <QueueConnectionIndicator />
      <button onClick={callNext} disabled={isPending}>Call Next</button>
    </>
  );
}
```

## Race-condition prevention

1. **DB transactions** — all mutations atomic in Prisma
2. **`pendingMutations` set** — socket events ignored for in-flight optimistic updates
3. **`updatedAt` comparison** — stale events discarded via `isNewerTicket()`
4. **Optimistic rollback** — `useCallNext` restores snapshot on server action failure
5. **Connection recovery** — Socket.io `connectionStateRecovery` + resubscribe on reconnect

## File map

| File | Role |
|------|------|
| `server.ts` | Custom HTTP server |
| `src/lib/realtime/socket-server.ts` | Socket.io init + subscribe validation |
| `src/lib/realtime/broadcast.ts` | Post-DB emit helpers |
| `src/lib/realtime/queue-realtime-service.ts` | Client subscription lifecycle |
| `src/lib/realtime/queue-sync.ts` | Event → store merge |
| `src/features/queues/stores/queue-store.ts` | Zustand state |
| `src/features/queues/hooks/use-queue-realtime.ts` | React hook |
