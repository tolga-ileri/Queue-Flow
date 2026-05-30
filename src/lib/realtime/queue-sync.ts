"use client";

import type { QueueTicket } from "@prisma/client";
import { QUEUE_EVENTS } from "@/lib/realtime/events";
import type {
  PositionChangedPayload,
  QueueSnapshot,
  RealtimeEnvelope,
  SessionStatusPayload,
  TicketPayload,
} from "@/lib/realtime/types";
import {
  deserializeQueue,
  deserializeSession,
  deserializeTicket,
} from "@/lib/realtime/serialize";

export type QueueSyncHandlers = {
  onJoined: (ticket: QueueTicket) => void;
  onUpdated: (snapshot: QueueSnapshot) => void;
  onTicketCalled: (ticket: QueueTicket) => void;
  onTicketCompleted: (ticket: QueueTicket) => void;
  onTicketCancelled: (ticket: QueueTicket) => void;
  onPaused: (sessionId: string) => void;
  onResumed: (sessionId: string) => void;
  onPositionChanged: (payload: PositionChangedPayload) => void;
};

/**
 * Applies incoming Socket.io queue events to the Zustand store.
 * Ignores events for a different sessionId than the one subscribed.
 */
export function createQueueEventHandlers(
  sessionId: string,
  handlers: QueueSyncHandlers,
): Record<string, (data: RealtimeEnvelope<unknown>) => void> {
  const guard = <T>(data: RealtimeEnvelope<T>, fn: (payload: T) => void): void => {
    if (data.sessionId !== sessionId) return;
    fn(data.payload);
  };

  return {
    [QUEUE_EVENTS.JOINED]: (data) =>
      guard(data as RealtimeEnvelope<TicketPayload>, (p) =>
        handlers.onJoined(deserializeTicket(p.ticket)),
      ),
    [QUEUE_EVENTS.UPDATED]: (data) =>
      guard(data as RealtimeEnvelope<QueueSnapshot>, (p) => handlers.onUpdated(p)),
    [QUEUE_EVENTS.TICKET_CALLED]: (data) =>
      guard(data as RealtimeEnvelope<TicketPayload>, (p) =>
        handlers.onTicketCalled(deserializeTicket(p.ticket)),
      ),
    [QUEUE_EVENTS.TICKET_COMPLETED]: (data) =>
      guard(data as RealtimeEnvelope<TicketPayload>, (p) =>
        handlers.onTicketCompleted(deserializeTicket(p.ticket)),
      ),
    [QUEUE_EVENTS.TICKET_CANCELLED]: (data) =>
      guard(data as RealtimeEnvelope<TicketPayload>, (p) =>
        handlers.onTicketCancelled(deserializeTicket(p.ticket)),
      ),
    [QUEUE_EVENTS.PAUSED]: (data) =>
      guard(data as RealtimeEnvelope<SessionStatusPayload>, (p) =>
        handlers.onPaused(p.session.id),
      ),
    [QUEUE_EVENTS.RESUMED]: (data) =>
      guard(data as RealtimeEnvelope<SessionStatusPayload>, (p) =>
        handlers.onResumed(p.session.id),
      ),
    [QUEUE_EVENTS.POSITION_CHANGED]: (data) =>
      guard(data as RealtimeEnvelope<PositionChangedPayload>, (p) =>
        handlers.onPositionChanged(p),
      ),
  };
}

/** Merge a full snapshot into store-compatible entities. */
export function snapshotToStoreData(snapshot: QueueSnapshot) {
  return {
    queue: deserializeQueue(snapshot.queue),
    session: deserializeSession(snapshot.session),
    tickets: snapshot.tickets.map(deserializeTicket),
  };
}

/**
 * Returns true if an incoming ticket update is newer than the local copy.
 * Prevents stale socket events from overwriting optimistic state.
 */
export function isNewerTicket(incoming: QueueTicket, local: QueueTicket | undefined): boolean {
  if (!local) return true;
  return incoming.updatedAt.getTime() >= local.updatedAt.getTime();
}
