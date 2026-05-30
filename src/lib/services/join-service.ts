import type { Branch, Business, Queue, QueueSession, QueueTicket, TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ACTIVE_TICKET_STATUSES, notDeleted } from "@/lib/db/helpers";
import {
  getActiveSession,
  getLiveTickets,
  joinQueue,
  type JoinQueueInput,
} from "@/lib/services/queue-service";
import type { GeofenceConfig } from "@/lib/geofence/types";
import { resolveGeofenceConfig } from "@/lib/geofence/config";
import type { ApiResult } from "@/types";

export type JoinContext = {
  business: Pick<Business, "id" | "name" | "slug">;
  branch: Pick<
    Branch,
    "id" | "name" | "slug" | "status" | "requireGeofence" | "city" | "addressLine1"
  >;
  queue: Pick<
    Queue,
    | "id"
    | "name"
    | "slug"
    | "status"
    | "allowQrJoin"
    | "requireGeofence"
    | "avgServiceMinutes"
    | "maxCapacity"
  >;
  session: QueueSession | null;
  qrCode: string | null;
  isJoinable: boolean;
  closedReason: string | null;
  geofence: GeofenceConfig;
};

export type GuestTicketView = {
  ticket: QueueTicket;
  queue: Queue;
  session: QueueSession;
  branch: Pick<Branch, "id" | "name" | "slug" | "city">;
  business: Pick<Business, "id" | "name" | "slug">;
  waitingAhead: number;
  currentlyCalled: QueueTicket | null;
  liveWaitingCount: number;
  ticketState: "active" | "called" | "serving" | "completed" | "cancelled" | "expired";
};

type ResolveJoinParams = {
  branchSlug: string;
  businessSlug?: string;
  queueSlug?: string;
  qrCode?: string;
};

export async function resolveJoinContext(params: ResolveJoinParams): Promise<JoinContext | null> {
  if (params.qrCode) {
    return resolveByQrCode(params.qrCode);
  }

  const branch = await prisma.branch.findFirst({
    where: {
      slug: params.branchSlug,
      ...notDeleted(),
      ...(params.businessSlug
        ? { business: { slug: params.businessSlug, ...notDeleted() } }
        : {}),
    },
    include: {
      business: { select: { id: true, name: true, slug: true } },
      queues: {
        where: { ...notDeleted(), ...(params.queueSlug ? { slug: params.queueSlug } : {}) },
        orderBy: { name: "asc" },
      },
    },
  });

  if (!branch) return null;

  const queue =
    (params.queueSlug
      ? branch.queues.find((q) => q.slug === params.queueSlug)
      : undefined) ??
    branch.queues.find((q) => q.status === "OPEN") ??
    branch.queues[0];

  if (!queue) return null;

  const session = await getActiveSession(queue.id);
  const { isJoinable, closedReason } = evaluateJoinEligibility(branch, queue, session);

  return {
    business: branch.business,
    branch: {
      id: branch.id,
      name: branch.name,
      slug: branch.slug,
      status: branch.status,
      requireGeofence: branch.requireGeofence,
      city: branch.city,
      addressLine1: branch.addressLine1,
    },
    queue: {
      id: queue.id,
      name: queue.name,
      slug: queue.slug,
      status: queue.status,
      allowQrJoin: queue.allowQrJoin,
      requireGeofence: queue.requireGeofence,
      avgServiceMinutes: queue.avgServiceMinutes,
      maxCapacity: queue.maxCapacity,
    },
    session,
    qrCode: null,
    isJoinable,
    closedReason,
    geofence: resolveGeofenceConfig(branch, queue),
  };
}

async function resolveByQrCode(code: string): Promise<JoinContext | null> {
  const qr = await prisma.qrCode.findFirst({
    where: { code, isActive: true, ...notDeleted() },
    include: {
      business: { select: { id: true, name: true, slug: true } },
      branch: true,
      queue: true,
    },
  });

  if (!qr || qr.expiresAt && qr.expiresAt < new Date()) return null;

  const session = await getActiveSession(qr.queueId);
  const { isJoinable, closedReason } = evaluateJoinEligibility(qr.branch, qr.queue, session);

  return {
    business: qr.business,
    branch: {
      id: qr.branch.id,
      name: qr.branch.name,
      slug: qr.branch.slug,
      status: qr.branch.status,
      requireGeofence: qr.branch.requireGeofence,
      city: qr.branch.city,
      addressLine1: qr.branch.addressLine1,
    },
    queue: {
      id: qr.queue.id,
      name: qr.queue.name,
      slug: qr.queue.slug,
      status: qr.queue.status,
      allowQrJoin: qr.queue.allowQrJoin,
      requireGeofence: qr.queue.requireGeofence,
      avgServiceMinutes: qr.queue.avgServiceMinutes,
      maxCapacity: qr.queue.maxCapacity,
    },
    session,
    qrCode: qr.code,
    isJoinable,
    closedReason,
    geofence: resolveGeofenceConfig(qr.branch, qr.queue),
  };
}

function evaluateJoinEligibility(
  branch: Pick<Branch, "status">,
  queue: Pick<Queue, "status" | "allowQrJoin">,
  session: QueueSession | null,
): { isJoinable: boolean; closedReason: string | null } {
  if (branch.status !== "ACTIVE") {
    return { isJoinable: false, closedReason: "This location is not accepting customers right now." };
  }
  if (queue.status !== "OPEN") {
    return { isJoinable: false, closedReason: "This queue is currently closed." };
  }
  if (!queue.allowQrJoin) {
    return { isJoinable: false, closedReason: "Online join is disabled for this queue." };
  }
  if (!session || session.status === "CLOSED") {
    return {
      isJoinable: false,
      closedReason:
        "This queue is not accepting customers yet. Please ask staff to open the queue session.",
    };
  }
  if (session.status === "PAUSED") {
    return {
      isJoinable: false,
      closedReason: "The queue is temporarily paused. Your spot will be saved when it resumes.",
    };
  }
  return { isJoinable: true, closedReason: null };
}

/** Resolves join context from URL path + query (QR code in path or ?code=). */
export async function resolveJoinFromRequest(params: {
  branchSlug: string;
  businessSlug?: string;
  queueSlug?: string;
  code?: string;
}): Promise<JoinContext | null> {
  const qrCode = params.code ?? (!params.businessSlug ? params.branchSlug : undefined);

  if (qrCode) {
    const byQr = await resolveJoinContext({ branchSlug: params.branchSlug, qrCode });
    if (byQr) return byQr;
  }

  if (!params.businessSlug && !params.queueSlug) {
    return null;
  }

  return resolveJoinContext({
    branchSlug: params.branchSlug,
    businessSlug: params.businessSlug,
    queueSlug: params.queueSlug,
  });
}

export async function findExistingGuestTicket(input: {
  sessionId: string;
  deviceSessionId: string;
}): Promise<QueueTicket | null> {
  const tickets = await prisma.queueTicket.findMany({
    where: {
      sessionId: input.sessionId,
      status: { in: [...ACTIVE_TICKET_STATUSES] },
      ...notDeleted(),
    },
  });

  return (
    tickets.find((t) => {
      const meta = t.metadata as Record<string, unknown> | null;
      return meta?.deviceSessionId === input.deviceSessionId;
    }) ?? null
  );
}

export type GuestJoinInput = JoinQueueInput & {
  deviceSessionId: string;
};

export type GuestJoinResult = {
  ticket: QueueTicket;
  session: QueueSession;
  queue: Queue;
  position: number;
  estimatedWaitMinutes: number;
  waitingAhead: number;
  isExisting: boolean;
};

export async function guestJoinQueue(
  input: GuestJoinInput,
): Promise<ApiResult<GuestJoinResult>> {
  const session = await getActiveSession(input.queueId);
  if (!session) {
    return { success: false, error: "Queue session is not active", code: "NO_SESSION" };
  }

  const existing = await findExistingGuestTicket({
    sessionId: session.id,
    deviceSessionId: input.deviceSessionId,
  });

  if (existing) {
    const queue = await prisma.queue.findFirst({ where: { id: input.queueId, ...notDeleted() } });
    if (!queue) {
      return { success: false, error: "Queue not found", code: "NOT_FOUND" };
    }

    const waitingAhead = await prisma.queueTicket.count({
      where: {
        sessionId: session.id,
        status: "WAITING",
        position: { lt: existing.position },
        ...notDeleted(),
      },
    });

    return {
      success: true,
      data: {
        ticket: existing,
        session,
        queue,
        position: existing.position,
        estimatedWaitMinutes: existing.estimatedWaitMinutes ?? 0,
        waitingAhead,
        isExisting: true,
      },
    };
  }

  const result = await joinQueue({
    ...input,
    joinMethod: input.joinMethod ?? "QR",
    metadata: { deviceSessionId: input.deviceSessionId },
  });

  if (!result.success) return result;

  return {
    success: true,
    data: { ...result.data, waitingAhead: result.data.position - 1, isExisting: false },
  };
}

function classifyTicketState(
  ticket: QueueTicket,
  session: QueueSession,
): GuestTicketView["ticketState"] {
  if (["COMPLETED"].includes(ticket.status)) return "completed";
  if (["CANCELLED", "NO_SHOW", "SKIPPED"].includes(ticket.status)) return "cancelled";
  if (ticket.status === "CALLED") return "called";
  if (ticket.status === "SERVING") return "serving";
  if (session.status === "CLOSED" || session.endedAt) return "expired";
  if (["WAITING"].includes(ticket.status)) return "active";
  return "expired";
}

export async function getGuestTicketView(
  ticketId: string,
  guestToken: string,
): Promise<ApiResult<GuestTicketView>> {
  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, guestToken, ...notDeleted() },
  });

  if (!ticket) {
    return { success: false, error: "Ticket not found", code: "NOT_FOUND" };
  }

  const [queue, session, branch, business, liveTickets] = await Promise.all([
    prisma.queue.findFirst({ where: { id: ticket.queueId, ...notDeleted() } }),
    prisma.queueSession.findFirst({ where: { id: ticket.sessionId, ...notDeleted() } }),
    prisma.branch.findFirst({
      where: { id: ticket.branchId, ...notDeleted() },
      select: { id: true, name: true, slug: true, city: true },
    }),
    prisma.business.findFirst({
      where: { id: ticket.businessId, ...notDeleted() },
      select: { id: true, name: true, slug: true },
    }),
    getLiveTickets(ticket.sessionId),
  ]);

  if (!queue || !session || !branch || !business) {
    return { success: false, error: "Queue context not found", code: "NOT_FOUND" };
  }

  const waitingAhead = liveTickets.filter(
    (t) => t.status === "WAITING" && t.position < ticket.position,
  ).length;

  const currentlyCalled =
    liveTickets.find((t) => t.status === "CALLED" || t.status === "SERVING") ?? null;

  return {
    success: true,
    data: {
      ticket,
      queue,
      session,
      branch,
      business,
      waitingAhead,
      currentlyCalled,
      liveWaitingCount: liveTickets.filter((t) => t.status === "WAITING").length,
      ticketState: classifyTicketState(ticket, session),
    },
  };
}

export function isActiveTicketStatus(status: TicketStatus): boolean {
  return (ACTIVE_TICKET_STATUSES as readonly TicketStatus[]).includes(status);
}
