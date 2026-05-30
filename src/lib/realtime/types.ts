import type { Queue, QueueSession, QueueTicket } from "@prisma/client";

/** Wire-safe ticket — Prisma Decimals/Dates serialized for JSON transport. */
export type SerializedTicket = Omit<
  QueueTicket,
  "joinLatitude" | "joinLongitude" | "createdAt" | "updatedAt" | "calledAt" | "servingAt" | "completedAt"
> & {
  joinLatitude: number | null;
  joinLongitude: number | null;
  createdAt: string;
  updatedAt: string;
  calledAt: string | null;
  servingAt: string | null;
  completedAt: string | null;
};

export type SerializedSession = Omit<
  QueueSession,
  "startedAt" | "endedAt" | "createdAt" | "updatedAt"
> & {
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SerializedQueue = Omit<Queue, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

/** Base envelope — every server event includes sessionId for client routing. */
export type RealtimeEnvelope<TPayload> = {
  sessionId: string;
  queueId: string;
  branchId: string;
  timestamp: string;
  payload: TPayload;
};

export type QueueSnapshot = {
  queue: SerializedQueue;
  session: SerializedSession;
  tickets: SerializedTicket[];
};

export type TicketPayload = { ticket: SerializedTicket };

export type PositionUpdate = {
  ticketId: string;
  position: number;
  estimatedWaitMinutes: number | null;
  waitingAhead: number;
};

export type PositionChangedPayload = {
  updates: PositionUpdate[];
};

export type SessionStatusPayload = {
  session: SerializedSession;
};

export type SubscribePayload = {
  sessionId: string;
  /** Guest clients pass their ticket guestToken for authorization. */
  guestToken?: string;
};

export type SubscribeAck =
  | { ok: true; snapshot: QueueSnapshot }
  | { ok: false; error: string };

export type UnsubscribePayload = {
  sessionId: string;
};
