import type { Queue, QueueSession, QueueTicket } from "@prisma/client";
import type { SerializedQueue, SerializedSession, SerializedTicket } from "@/lib/realtime/types";

function decimalToNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function serializeTicket(ticket: QueueTicket): SerializedTicket {
  return {
    ...ticket,
    joinLatitude: decimalToNumber(ticket.joinLatitude),
    joinLongitude: decimalToNumber(ticket.joinLongitude),
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    calledAt: ticket.calledAt?.toISOString() ?? null,
    servingAt: ticket.servingAt?.toISOString() ?? null,
    completedAt: ticket.completedAt?.toISOString() ?? null,
  };
}

export function serializeSession(session: QueueSession): SerializedSession {
  return {
    ...session,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}

export function serializeQueue(queue: Queue): SerializedQueue {
  return {
    ...queue,
    createdAt: queue.createdAt.toISOString(),
    updatedAt: queue.updatedAt.toISOString(),
  };
}

/** Deserialize wire ticket back to Date fields for Zustand store compatibility. */
export function deserializeTicket(serialized: SerializedTicket): QueueTicket {
  return {
    ...serialized,
    joinLatitude: serialized.joinLatitude as unknown as QueueTicket["joinLatitude"],
    joinLongitude: serialized.joinLongitude as unknown as QueueTicket["joinLongitude"],
    createdAt: new Date(serialized.createdAt),
    updatedAt: new Date(serialized.updatedAt),
    calledAt: serialized.calledAt ? new Date(serialized.calledAt) : null,
    servingAt: serialized.servingAt ? new Date(serialized.servingAt) : null,
    completedAt: serialized.completedAt ? new Date(serialized.completedAt) : null,
  };
}

export function deserializeSession(serialized: SerializedSession): QueueSession {
  return {
    ...serialized,
    startedAt: new Date(serialized.startedAt),
    endedAt: serialized.endedAt ? new Date(serialized.endedAt) : null,
    createdAt: new Date(serialized.createdAt),
    updatedAt: new Date(serialized.updatedAt),
  };
}

export function deserializeQueue(serialized: SerializedQueue): Queue {
  return {
    ...serialized,
    createdAt: new Date(serialized.createdAt),
    updatedAt: new Date(serialized.updatedAt),
  };
}
