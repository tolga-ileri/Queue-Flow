import type { Branch, Queue, QueueSession, QueueTicket } from "@prisma/client";
import type { QueueWithLiveCount } from "@/lib/services/queue-service";
import {
  deserializeQueue,
  deserializeSession,
  deserializeTicket,
  serializeQueue,
  serializeSession,
  serializeTicket,
} from "@/lib/realtime/serialize";
import type {
  SerializedQueue,
  SerializedSession,
  SerializedTicket,
} from "@/lib/realtime/types";

function decimalToNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function dateToIso(value: Date | null | undefined): string | null {
  if (!value) return null;
  return value.toISOString();
}

/** Plain JSON-safe branch for Client Components. */
export type ClientBranch = Omit<
  Branch,
  "latitude" | "longitude" | "createdAt" | "updatedAt" | "deletedAt"
> & {
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type ClientQueueWithLiveCount = SerializedQueue & { waitingCount: number };

export type ClientBoardData = {
  queue: SerializedQueue;
  session: SerializedSession;
  tickets: SerializedTicket[];
};

export type ClientBranchOverview = ClientBranch & {
  queueCount: number;
  waitingCount: number;
  servingCount: number;
};

export function serializeBranchOverview(
  branch: Branch & { queueCount: number; waitingCount: number; servingCount: number },
): ClientBranchOverview {
  return {
    ...serializeBranch(branch),
    queueCount: branch.queueCount,
    waitingCount: branch.waitingCount,
    servingCount: branch.servingCount,
  };
}

export function serializeBranch(branch: Branch): ClientBranch {
  return {
    ...branch,
    latitude: decimalToNumber(branch.latitude),
    longitude: decimalToNumber(branch.longitude),
    createdAt: branch.createdAt.toISOString(),
    updatedAt: branch.updatedAt.toISOString(),
    deletedAt: dateToIso(branch.deletedAt),
  };
}

export function deserializeBranch(client: ClientBranch): Branch {
  return {
    ...client,
    latitude: client.latitude as unknown as Branch["latitude"],
    longitude: client.longitude as unknown as Branch["longitude"],
    createdAt: new Date(client.createdAt),
    updatedAt: new Date(client.updatedAt),
    deletedAt: client.deletedAt ? new Date(client.deletedAt) : null,
  };
}

export function serializeQueueWithLiveCount(queue: QueueWithLiveCount): ClientQueueWithLiveCount {
  return {
    ...serializeQueue(queue),
    waitingCount: queue.waitingCount,
  };
}

export function deserializeQueueWithLiveCount(client: ClientQueueWithLiveCount): QueueWithLiveCount {
  return {
    ...deserializeQueue(client),
    waitingCount: client.waitingCount,
  };
}

export function serializeBoardData(data: {
  queue: Queue;
  session: QueueSession;
  tickets: QueueTicket[];
}): ClientBoardData {
  return {
    queue: serializeQueue(data.queue),
    session: serializeSession(data.session),
    tickets: data.tickets.map(serializeTicket),
  };
}

export function deserializeBoardData(data: ClientBoardData): {
  queue: Queue;
  session: QueueSession;
  tickets: QueueTicket[];
} {
  return {
    queue: deserializeQueue(data.queue),
    session: deserializeSession(data.session),
    tickets: data.tickets.map(deserializeTicket),
  };
}

export function serializeTicketForClient(ticket: QueueTicket): SerializedTicket {
  return serializeTicket(ticket);
}

export function deserializeTicketFromClient(ticket: SerializedTicket): QueueTicket {
  return deserializeTicket(ticket);
}
