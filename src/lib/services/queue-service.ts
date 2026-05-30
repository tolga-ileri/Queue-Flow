import {
  AnalyticsEventType,
  JoinMethod,
  TicketStatus,
  type Prisma,
  type Queue,
  type QueueSession,
  type QueueTicket,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  ACTIVE_TICKET_STATUSES,
  estimateWaitMinutes,
  formatDisplayCode,
  notDeleted,
} from "@/lib/db/helpers";
import { resolveGeofenceConfig } from "@/lib/geofence/config";
import { validateJoinLocation } from "@/lib/geofence/validate";
import type { ApiResult } from "@/types";
import {
  broadcastQueueJoined,
  broadcastTicketCalled,
  broadcastTicketCancelled,
  broadcastTicketCompleted,
  broadcastQueuePaused,
  broadcastQueueResumed,
  broadcastWaitingPositions,
} from "@/lib/realtime/broadcast";

export type JoinQueueInput = {
  queueId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  joinMethod?: JoinMethod;
  joinLatitude?: number;
  joinLongitude?: number;
  qrCode?: string;
  metadata?: Record<string, unknown>;
};

type JoinQueueResult = {
  ticket: QueueTicket;
  session: QueueSession;
  queue: Queue;
  position: number;
  estimatedWaitMinutes: number;
};

export async function getActiveSession(queueId: string): Promise<QueueSession | null> {
  return prisma.queueSession.findFirst({
    where: {
      queueId,
      status: "ACTIVE",
      ...notDeleted(),
    },
    orderBy: { startedAt: "desc" },
  });
}

/** Active or paused session — used for operator board views. */
export async function getLiveSession(queueId: string): Promise<QueueSession | null> {
  return prisma.queueSession.findFirst({
    where: {
      queueId,
      status: { in: ["ACTIVE", "PAUSED"] },
      ...notDeleted(),
    },
    orderBy: { startedAt: "desc" },
  });
}

export async function getLiveTickets(sessionId: string): Promise<QueueTicket[]> {
  return prisma.queueTicket.findMany({
    where: {
      sessionId,
      status: { in: [...ACTIVE_TICKET_STATUSES] },
      ...notDeleted(),
    },
    orderBy: { position: "asc" },
    select: {
      id: true,
      businessId: true,
      branchId: true,
      queueId: true,
      sessionId: true,
      ticketNumber: true,
      displayCode: true,
      position: true,
      status: true,
      customerName: true,
      customerPhone: true,
      customerEmail: true,
      guestToken: true,
      joinMethod: true,
      joinLatitude: true,
      joinLongitude: true,
      withinGeofence: true,
      estimatedWaitMinutes: true,
      calledAt: true,
      servingAt: true,
      completedAt: true,
      calledById: true,
      servedById: true,
      metadata: true,
      createdAt: true,
      updatedAt: true,
      deletedAt: true,
    },
  }) as Promise<QueueTicket[]>;
}

export async function getQueueBoard(queueId: string): Promise<
  ApiResult<{
    queue: Queue;
    session: QueueSession;
    tickets: QueueTicket[];
    businessId: string;
  }>
> {
  const queue = await prisma.queue.findFirst({
    where: { id: queueId, ...notDeleted() },
    include: { branch: { select: { businessId: true } } },
  });

  if (!queue) {
    return { success: false, error: "Queue not found", code: "NOT_FOUND" };
  }

  const session = await getLiveSession(queueId);
  if (!session) {
    return { success: false, error: "No active queue session", code: "NO_SESSION" };
  }

  const tickets = await getLiveTickets(session.id);

  return {
    success: true,
    data: {
      queue,
      session,
      tickets,
      businessId: queue.branch.businessId,
    },
  };
}

export async function joinQueue(input: JoinQueueInput): Promise<ApiResult<JoinQueueResult>> {
  const queue = await prisma.queue.findFirst({
    where: { id: input.queueId, ...notDeleted() },
    include: {
      branch: true,
    },
  });

  if (!queue) {
    return { success: false, error: "Queue not found", code: "NOT_FOUND" };
  }

  if (queue.status !== "OPEN") {
    return { success: false, error: "Queue is not accepting customers", code: "QUEUE_CLOSED" };
  }

  if (input.joinMethod === "QR" && !queue.allowQrJoin) {
    return { success: false, error: "QR join is disabled for this queue", code: "QR_DISABLED" };
  }

  const session = await getActiveSession(queue.id);
  if (!session) {
    return { success: false, error: "No active queue session", code: "NO_SESSION" };
  }

  if (queue.maxCapacity) {
    const waitingCount = await prisma.queueTicket.count({
      where: {
        sessionId: session.id,
        status: { in: [...ACTIVE_TICKET_STATUSES] },
        ...notDeleted(),
      },
    });
    if (waitingCount >= queue.maxCapacity) {
      return { success: false, error: "Queue is at capacity", code: "CAPACITY_FULL" };
    }
  }

  let withinGeofence: boolean | null = null;
  const geofenceConfig = resolveGeofenceConfig(queue.branch, queue);
  const geofenceCheck = validateJoinLocation(
    geofenceConfig,
    input.joinLatitude !== undefined && input.joinLongitude !== undefined
      ? { latitude: input.joinLatitude, longitude: input.joinLongitude }
      : null,
  );

  if (geofenceConfig.required) {
    if (!geofenceCheck.allowed) {
      return {
        success: false,
        error: geofenceCheck.message,
        code:
          geofenceCheck.code === "OUTSIDE_GEOFENCE"
            ? "OUTSIDE_GEOFENCE"
            : geofenceCheck.code === "BRANCH_LOCATION_UNAVAILABLE"
              ? "BRANCH_LOCATION_UNAVAILABLE"
              : "GEOFENCE_REQUIRED",
      };
    }
    withinGeofence = geofenceCheck.withinGeofence;
  }

  if (input.qrCode) {
    await prisma.qrCode.updateMany({
      where: { code: input.qrCode, queueId: queue.id, isActive: true, ...notDeleted() },
      data: {
        scanCount: { increment: 1 },
        lastScannedAt: new Date(),
      },
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    if (queue.maxCapacity) {
      const activeCount = await tx.queueTicket.count({
        where: {
          sessionId: session.id,
          status: { in: [...ACTIVE_TICKET_STATUSES] },
          ...notDeleted(),
        },
      });
      if (activeCount >= queue.maxCapacity) {
        throw new Error("CAPACITY_FULL");
      }
    }

    const updatedSession = await tx.queueSession.update({
      where: { id: session.id },
      data: { lastTicketNumber: { increment: 1 } },
    });

    const ticketNumber = updatedSession.lastTicketNumber;
    const waitingAhead = await tx.queueTicket.count({
      where: {
        sessionId: session.id,
        status: TicketStatus.WAITING,
        ...notDeleted(),
      },
    });
    const position = waitingAhead + 1;
    const estimatedWait = estimateWaitMinutes(position, queue.avgServiceMinutes);

    const ticket = await tx.queueTicket.create({
      data: {
        sessionId: session.id,
        queueId: queue.id,
        branchId: queue.branchId,
        businessId: queue.branch.businessId,
        ticketNumber,
        displayCode: formatDisplayCode(queue.ticketPrefix, ticketNumber),
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail,
        status: TicketStatus.WAITING,
        position,
        estimatedWaitMinutes: estimatedWait,
        joinMethod: input.joinMethod ?? JoinMethod.QR,
        joinLatitude: input.joinLatitude,
        joinLongitude: input.joinLongitude,
        withinGeofence,
        metadata: {
          ...(typeof input.metadata === "object" ? input.metadata : {}),
        } as Prisma.InputJsonValue,
      },
    });

    await tx.ticketHistory.create({
      data: {
        ticketId: ticket.id,
        fromStatus: null,
        toStatus: TicketStatus.WAITING,
        reason: "Customer joined queue",
      },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId: queue.branch.businessId,
        branchId: queue.branchId,
        queueId: queue.id,
        sessionId: session.id,
        ticketId: ticket.id,
        eventType: AnalyticsEventType.TICKET_JOINED,
        payload: {
          joinMethod: input.joinMethod ?? JoinMethod.QR,
          withinGeofence,
        },
      },
    });

    return { ticket, session: updatedSession, position, estimatedWait };
  }).catch((err: unknown) => {
    if (err instanceof Error && err.message === "CAPACITY_FULL") {
      return null;
    }
    throw err;
  });

  if (!result) {
    return { success: false, error: "Queue is at capacity", code: "CAPACITY_FULL" };
  }

  broadcastQueueJoined(result.session, result.ticket);
  void broadcastWaitingPositions(result.session);

  return {
    success: true,
    data: {
      ticket: result.ticket,
      session: result.session,
      queue,
      position: result.position,
      estimatedWaitMinutes: result.estimatedWait,
    },
  };
}

export async function callNextTicket(
  queueId: string,
  actorId: string,
): Promise<ApiResult<QueueTicket | null>> {
  const session = await getActiveSession(queueId);
  if (!session) {
    return { success: false, error: "No active queue session", code: "NO_SESSION" };
  }

  try {
    const ticket = await prisma.$transaction(async (tx) => {
      const activeTicket = await tx.queueTicket.findFirst({
        where: {
          sessionId: session.id,
          status: { in: [TicketStatus.CALLED, TicketStatus.SERVING] },
          ...notDeleted(),
        },
      });

      if (activeTicket) {
        throw new Error("ACTIVE_TICKET_EXISTS");
      }

      const next = await tx.queueTicket.findFirst({
        where: {
          sessionId: session.id,
          status: TicketStatus.WAITING,
          ...notDeleted(),
        },
        orderBy: { position: "asc" },
      });

      if (!next) return null;

      const updated = await tx.queueTicket.updateMany({
        where: { id: next.id, status: TicketStatus.WAITING },
        data: {
          status: TicketStatus.CALLED,
          calledAt: new Date(),
          calledById: actorId,
        },
      });

      if (updated.count === 0) return null;

      const called = await tx.queueTicket.findFirst({ where: { id: next.id } });
      if (!called) return null;

      await tx.ticketHistory.create({
        data: {
          ticketId: called.id,
          fromStatus: TicketStatus.WAITING,
          toStatus: TicketStatus.CALLED,
          actorId,
          reason: "Called by staff",
        },
      });

      await tx.analyticsEvent.create({
        data: {
          businessId: called.businessId,
          branchId: called.branchId,
          queueId: called.queueId,
          sessionId: called.sessionId,
          ticketId: called.id,
          actorId,
          eventType: AnalyticsEventType.TICKET_CALLED,
        },
      });

      return called;
    });

    if (!ticket) {
      return { success: true, data: null };
    }

    broadcastTicketCalled(session, ticket);
    void broadcastWaitingPositions(session);

    return { success: true, data: ticket };
  } catch (err) {
    if (err instanceof Error && err.message === "ACTIVE_TICKET_EXISTS") {
      return {
        success: false,
        error: "Complete or cancel the current ticket before calling next",
        code: "ACTIVE_TICKET_EXISTS",
      };
    }
    throw err;
  }
}

export async function completeTicket(
  ticketId: string,
  actorId: string,
): Promise<ApiResult<QueueTicket>> {
  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, ...notDeleted() },
  });

  if (!ticket) {
    return { success: false, error: "Ticket not found", code: "NOT_FOUND" };
  }

  const session = await prisma.queueSession.findFirst({
    where: { id: ticket.sessionId, ...notDeleted() },
  });

  if (!session) {
    return { success: false, error: "Session not found", code: "NOT_FOUND" };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.queueTicket.updateMany({
      where: {
        id: ticketId,
        status: { in: [TicketStatus.CALLED, TicketStatus.SERVING] },
      },
      data: {
        status: TicketStatus.COMPLETED,
        completedAt: new Date(),
        servedById: actorId,
      },
    });

    if (result.count === 0) {
      throw new Error("INVALID_STATUS");
    }

    const completed = await tx.queueTicket.findFirst({ where: { id: ticketId } });
    if (!completed) throw new Error("NOT_FOUND");

    await tx.ticketHistory.create({
      data: {
        ticketId,
        fromStatus: ticket.status,
        toStatus: TicketStatus.COMPLETED,
        actorId,
        reason: "Completed by staff",
      },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId: completed.businessId,
        branchId: completed.branchId,
        queueId: completed.queueId,
        sessionId: completed.sessionId,
        ticketId: completed.id,
        actorId,
        eventType: AnalyticsEventType.TICKET_COMPLETED,
      },
    });

    return completed;
  }).catch((err: unknown) => {
    if (err instanceof Error && err.message === "INVALID_STATUS") return null;
    throw err;
  });

  if (!updated) {
    return {
      success: false,
      error: "Ticket could not be completed — status may have changed",
      code: "INVALID_STATUS",
    };
  }

  broadcastTicketCompleted(session, updated);
  void broadcastWaitingPositions(session);

  return { success: true, data: updated };
}

export async function cancelTicket(
  ticketId: string,
  actorId: string,
  reason = "Cancelled by staff",
): Promise<ApiResult<QueueTicket>> {
  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, ...notDeleted() },
  });

  if (!ticket) {
    return { success: false, error: "Ticket not found", code: "NOT_FOUND" };
  }

  const terminal: TicketStatus[] = [
    TicketStatus.COMPLETED,
    TicketStatus.CANCELLED,
    TicketStatus.NO_SHOW,
    TicketStatus.SKIPPED,
  ];
  if (terminal.includes(ticket.status)) {
    return { success: false, error: "Ticket is already closed", code: "INVALID_STATUS" };
  }

  const session = await prisma.queueSession.findFirst({
    where: { id: ticket.sessionId, ...notDeleted() },
  });

  if (!session) {
    return { success: false, error: "Session not found", code: "NOT_FOUND" };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.queueTicket.updateMany({
      where: {
        id: ticketId,
        status: { notIn: terminal },
      },
      data: { status: TicketStatus.CANCELLED, completedAt: new Date() },
    });

    if (result.count === 0) {
      throw new Error("INVALID_STATUS");
    }

    const cancelled = await tx.queueTicket.findFirst({ where: { id: ticketId } });
    if (!cancelled) throw new Error("NOT_FOUND");

    await tx.ticketHistory.create({
      data: {
        ticketId,
        fromStatus: ticket.status,
        toStatus: TicketStatus.CANCELLED,
        actorId,
        reason,
      },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId: cancelled.businessId,
        branchId: cancelled.branchId,
        queueId: cancelled.queueId,
        sessionId: cancelled.sessionId,
        ticketId: cancelled.id,
        actorId,
        eventType: AnalyticsEventType.TICKET_CANCELLED,
      },
    });

    return cancelled;
  }).catch((err: unknown) => {
    if (err instanceof Error && err.message === "INVALID_STATUS") return null;
    throw err;
  });

  if (!updated) {
    return {
      success: false,
      error: "Ticket could not be cancelled — status may have changed",
      code: "INVALID_STATUS",
    };
  }

  broadcastTicketCancelled(session, updated);
  void broadcastWaitingPositions(session);

  return { success: true, data: updated };
}

export async function pauseQueueSession(
  sessionId: string,
  actorId: string,
): Promise<ApiResult<QueueSession>> {
  const session = await prisma.queueSession.findFirst({
    where: { id: sessionId, status: "ACTIVE", ...notDeleted() },
    include: { queue: { include: { branch: { select: { businessId: true } } } } },
  });

  if (!session) {
    return { success: false, error: "Active session not found", code: "NOT_FOUND" };
  }

  const businessId = session.queue.branch.businessId;

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.queueSession.update({
      where: { id: sessionId },
      data: { status: "PAUSED" },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId,
        branchId: session.branchId,
        queueId: session.queueId,
        sessionId,
        actorId,
        eventType: AnalyticsEventType.QUEUE_PAUSED,
      },
    });

    return result;
  });

  broadcastQueuePaused(updated);

  return { success: true, data: updated };
}

export async function resumeQueueSession(
  sessionId: string,
  actorId: string,
): Promise<ApiResult<QueueSession>> {
  const session = await prisma.queueSession.findFirst({
    where: { id: sessionId, status: "PAUSED", ...notDeleted() },
    include: { queue: { include: { branch: { select: { businessId: true } } } } },
  });

  if (!session) {
    return { success: false, error: "Paused session not found", code: "NOT_FOUND" };
  }

  const businessId = session.queue.branch.businessId;

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.queueSession.update({
      where: { id: sessionId },
      data: { status: "ACTIVE" },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId,
        branchId: session.branchId,
        queueId: session.queueId,
        sessionId,
        actorId,
        eventType: AnalyticsEventType.QUEUE_RESUMED,
      },
    });

    return result;
  });

  broadcastQueueResumed(updated);

  return { success: true, data: updated };
}

/** Opens or resumes a queue session so customers can join via QR. */
export async function openQueueSession(
  queueId: string,
  actorId: string,
): Promise<ApiResult<QueueSession>> {
  const queue = await prisma.queue.findFirst({
    where: { id: queueId, ...notDeleted() },
    include: { branch: { select: { id: true, businessId: true } } },
  });

  if (!queue) {
    return { success: false, error: "Queue not found", code: "NOT_FOUND" };
  }

  if (queue.status !== "OPEN") {
    return { success: false, error: "This queue is closed", code: "QUEUE_CLOSED" };
  }

  const live = await getLiveSession(queueId);
  if (live?.status === "ACTIVE") {
    return { success: true, data: live };
  }
  if (live?.status === "PAUSED") {
    return resumeQueueSession(live.id, actorId);
  }

  const session = await prisma.$transaction(async (tx) => {
    const created = await tx.queueSession.create({
      data: {
        queueId: queue.id,
        branchId: queue.branchId,
        status: "ACTIVE",
        startedById: actorId,
      },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId: queue.branch.businessId,
        branchId: queue.branchId,
        queueId: queue.id,
        sessionId: created.id,
        actorId,
        eventType: AnalyticsEventType.SESSION_STARTED,
      },
    });

    return created;
  });

  return { success: true, data: session };
}

export async function getTicketByGuestToken(
  guestToken: string,
): Promise<ApiResult<QueueTicket & { waitingAhead: number }>> {
  const ticket = await prisma.queueTicket.findFirst({
    where: { guestToken, ...notDeleted() },
  });

  if (!ticket) {
    return { success: false, error: "Ticket not found", code: "NOT_FOUND" };
  }

  const waitingAhead = await prisma.queueTicket.count({
    where: {
      sessionId: ticket.sessionId,
      status: TicketStatus.WAITING,
      position: { lt: ticket.position },
      ...notDeleted(),
    },
  });

  return { success: true, data: { ...ticket, waitingAhead } };
}

export async function getQueuesByBranch(branchId: string): Promise<Queue[]> {
  return prisma.queue.findMany({
    where: { branchId, ...notDeleted() },
    orderBy: { name: "asc" },
  });
}

export type QueueWithLiveCount = Queue & { waitingCount: number };

export async function getQueuesWithLiveCounts(
  branchId: string,
): Promise<QueueWithLiveCount[]> {
  const queues = await getQueuesByBranch(branchId);

  const counts = await prisma.queueTicket.groupBy({
    by: ["queueId"],
    where: {
      branchId,
      status: TicketStatus.WAITING,
      ...notDeleted(),
      session: { status: { in: ["ACTIVE", "PAUSED"] }, ...notDeleted() },
    },
    _count: { id: true },
  });

  const countMap = new Map(counts.map((c) => [c.queueId, c._count.id]));

  return queues.map((queue) => ({
    ...queue,
    waitingCount: countMap.get(queue.id) ?? 0,
  }));
}

const DEMO_CUSTOMER_NAMES = [
  "Alex Kim",
  "Jordan Lee",
  "Sam Rivera",
  "Taylor Wong",
  "Casey Brown",
  "Riley Chen",
  "Morgan Patel",
  "Jamie Foster",
];

/** Demo simulation — creates a realistic waiting ticket for jury presentations. */
export async function simulateDemoCustomerJoin(
  queueId: string,
): Promise<ApiResult<JoinQueueResult>> {
  const name = DEMO_CUSTOMER_NAMES[Math.floor(Math.random() * DEMO_CUSTOMER_NAMES.length)]!;
  return joinQueue({
    queueId,
    customerName: `${name} (Demo)`,
    joinMethod: JoinMethod.STAFF,
    metadata: { demo: true, simulatedAt: new Date().toISOString() },
  });
}
