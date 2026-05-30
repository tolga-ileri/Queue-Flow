import type { QueueSession, QueueTicket } from "@prisma/client";
import { getIO } from "@/lib/realtime/io";
import { QUEUE_EVENTS } from "@/lib/realtime/events";
import { sessionRoom } from "@/lib/realtime/rooms";
import {
  serializeQueue,
  serializeSession,
  serializeTicket,
} from "@/lib/realtime/serialize";
import type {
  PositionChangedPayload,
  PositionUpdate,
  QueueSnapshot,
  RealtimeEnvelope,
  SessionStatusPayload,
  TicketPayload,
} from "@/lib/realtime/types";
import { getLiveTickets, getQueueBoard } from "@/lib/services/queue-service";
import {
  notifySessionQueuePaused,
  notifySessionQueueResumed,
  notifyTicketCalled,
  notifyWaitingPositionUpdates,
  triggerPushNotification,
} from "@/lib/push/triggers";

function envelope<T>(
  session: Pick<QueueSession, "id" | "queueId" | "branchId">,
  payload: T,
): RealtimeEnvelope<T> {
  return {
    sessionId: session.id,
    queueId: session.queueId,
    branchId: session.branchId,
    timestamp: new Date().toISOString(),
    payload,
  };
}

async function buildSnapshot(queueId: string): Promise<QueueSnapshot | null> {
  const board = await getQueueBoard(queueId);
  if (!board.success) return null;

  return {
    queue: serializeQueue(board.data.queue),
    session: serializeSession(board.data.session),
    tickets: board.data.tickets.map(serializeTicket),
  };
}

/** Safe emit — no-ops when Socket.io is unavailable (e.g. static build). */
function emitToSession<T>(
  sessionId: string,
  event: string,
  data: RealtimeEnvelope<T>,
): void {
  const io = getIO();
  if (!io) return;
  io.to(sessionRoom(sessionId)).emit(event, data);
}

export async function broadcastQueueUpdated(
  queueId: string,
  session: QueueSession,
): Promise<void> {
  const snapshot = await buildSnapshot(queueId);
  if (!snapshot) return;
  emitToSession(session.id, QUEUE_EVENTS.UPDATED, envelope(session, snapshot));
}

export function broadcastQueueJoined(
  session: QueueSession,
  ticket: QueueTicket,
): void {
  const payload: TicketPayload = { ticket: serializeTicket(ticket) };
  emitToSession(session.id, QUEUE_EVENTS.JOINED, envelope(session, payload));
}

export function broadcastTicketCalled(
  session: QueueSession,
  ticket: QueueTicket,
): void {
  const payload: TicketPayload = { ticket: serializeTicket(ticket) };
  emitToSession(session.id, QUEUE_EVENTS.TICKET_CALLED, envelope(session, payload));
  triggerPushNotification(() => notifyTicketCalled(ticket), "ticket-called");
}

export function broadcastTicketCompleted(
  session: QueueSession,
  ticket: QueueTicket,
): void {
  const payload: TicketPayload = { ticket: serializeTicket(ticket) };
  emitToSession(session.id, QUEUE_EVENTS.TICKET_COMPLETED, envelope(session, payload));
}

export function broadcastTicketCancelled(
  session: QueueSession,
  ticket: QueueTicket,
): void {
  const payload: TicketPayload = { ticket: serializeTicket(ticket) };
  emitToSession(session.id, QUEUE_EVENTS.TICKET_CANCELLED, envelope(session, payload));
}

export function broadcastQueuePaused(session: QueueSession): void {
  const payload: SessionStatusPayload = { session: serializeSession(session) };
  emitToSession(session.id, QUEUE_EVENTS.PAUSED, envelope(session, payload));
  triggerPushNotification(() => notifySessionQueuePaused(session), "queue-paused");
}

export function broadcastQueueResumed(session: QueueSession): void {
  const payload: SessionStatusPayload = { session: serializeSession(session) };
  emitToSession(session.id, QUEUE_EVENTS.RESUMED, envelope(session, payload));
  triggerPushNotification(() => notifySessionQueueResumed(session), "queue-resumed");
}

export function broadcastPositionChanged(
  session: QueueSession,
  updates: PositionUpdate[],
): void {
  if (updates.length === 0) return;
  const payload: PositionChangedPayload = { updates };
  emitToSession(session.id, QUEUE_EVENTS.POSITION_CHANGED, envelope(session, payload));
}

/** Compute waiting-ahead counts and emit position-changed for all waiting tickets. */
export async function broadcastWaitingPositions(session: QueueSession): Promise<void> {
  const tickets = await getLiveTickets(session.id);
  const waiting = tickets
    .filter((t) => t.status === "WAITING")
    .sort((a, b) => a.position - b.position);

  const updates: PositionUpdate[] = waiting.map((ticket, index) => ({
    ticketId: ticket.id,
    position: ticket.position,
    estimatedWaitMinutes: ticket.estimatedWaitMinutes,
    waitingAhead: index,
  }));

  broadcastPositionChanged(session, updates);
  triggerPushNotification(
    () =>
      notifyWaitingPositionUpdates(
        session,
        updates.map((u) => ({ ticketId: u.ticketId, waitingAhead: u.waitingAhead })),
      ),
    "queue-approaching",
  );
}

export async function getSessionSnapshotForSubscribe(
  queueId: string,
  sessionId: string,
): Promise<QueueSnapshot | null> {
  const board = await getQueueBoard(queueId);
  if (!board.success || board.data.session.id !== sessionId) return null;

  return {
    queue: serializeQueue(board.data.queue),
    session: serializeSession(board.data.session),
    tickets: board.data.tickets.map(serializeTicket),
  };
}

export type { QueueSnapshot };
