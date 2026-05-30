import type { Branch, BranchStatus, Business } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { getQueuesWithLiveCounts } from "@/lib/services/queue-service";

export type ActivityItem = {
  id: string;
  eventType: string;
  label: string;
  branchName: string | null;
  queueName: string | null;
  createdAt: Date;
};

export type BranchOverview = Branch & {
  queueCount: number;
  waitingCount: number;
  servingCount: number;
};

export type DashboardOverview = {
  business: Pick<Business, "id" | "name" | "slug" | "subscriptionTier">;
  branches: BranchOverview[];
  kpis: {
    totalWaiting: number;
    activeSessions: number;
    servingNow: number;
    completedToday: number;
  };
  recentActivity: ActivityItem[];
};

const EVENT_LABELS: Record<string, string> = {
  SESSION_STARTED: "Session started",
  SESSION_CLOSED: "Session closed",
  TICKET_JOINED: "Customer joined",
  TICKET_CALLED: "Ticket called",
  TICKET_SERVING: "Now serving",
  TICKET_COMPLETED: "Ticket completed",
  TICKET_NO_SHOW: "No-show",
  TICKET_CANCELLED: "Ticket cancelled",
  QUEUE_PAUSED: "Queue paused",
  QUEUE_RESUMED: "Queue resumed",
  QR_SCANNED: "QR code scanned",
  NOTIFICATION_SENT: "Notification sent",
};

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function getDashboardOverview(businessId: string): Promise<DashboardOverview | null> {
  const business = await prisma.business.findFirst({
    where: { id: businessId, ...notDeleted() },
    select: { id: true, name: true, slug: true, subscriptionTier: true },
  });

  if (!business) return null;

  const branches = await prisma.branch.findMany({
    where: { businessId, ...notDeleted() },
    orderBy: { name: "asc" },
  });

  const branchOverviews: BranchOverview[] = await Promise.all(
    branches.map(async (branch) => {
      const queues = await getQueuesWithLiveCounts(branch.id);
      const servingCount = await prisma.queueTicket.count({
        where: {
          branchId: branch.id,
          status: { in: ["CALLED", "SERVING"] },
          ...notDeleted(),
          session: { status: { in: ["ACTIVE", "PAUSED"] }, ...notDeleted() },
        },
      });

      return {
        ...branch,
        queueCount: queues.length,
        waitingCount: queues.reduce((sum, q) => sum + q.waitingCount, 0),
        servingCount,
      };
    }),
  );

  const today = startOfToday();

  const [totalWaiting, activeSessions, servingNow, completedToday, events] = await Promise.all([
    prisma.queueTicket.count({
      where: {
        businessId,
        status: "WAITING",
        ...notDeleted(),
        session: { status: { in: ["ACTIVE", "PAUSED"] }, ...notDeleted() },
      },
    }),
    prisma.queueSession.count({
      where: {
        branch: { businessId, ...notDeleted() },
        status: { in: ["ACTIVE", "PAUSED"] },
        ...notDeleted(),
      },
    }),
    prisma.queueTicket.count({
      where: {
        businessId,
        status: { in: ["CALLED", "SERVING"] },
        ...notDeleted(),
        session: { status: { in: ["ACTIVE", "PAUSED"] }, ...notDeleted() },
      },
    }),
    prisma.queueTicket.count({
      where: {
        businessId,
        status: "COMPLETED",
        completedAt: { gte: today },
        ...notDeleted(),
      },
    }),
    prisma.analyticsEvent.findMany({
      where: { businessId },
      include: {
        branch: { select: { name: true } },
        queue: { select: { name: true } },
      },
      orderBy: { occurredAt: "desc" },
      take: 12,
    }),
  ]);

  return {
    business,
    branches: branchOverviews,
    kpis: { totalWaiting, activeSessions, servingNow, completedToday },
    recentActivity: events.map((e) => ({
      id: e.id,
      eventType: e.eventType,
      label: EVENT_LABELS[e.eventType] ?? e.eventType,
      branchName: e.branch?.name ?? null,
      queueName: e.queue?.name ?? null,
      createdAt: e.occurredAt,
    })),
  };
}

export async function getBranchById(
  branchId: string,
  businessId: string,
): Promise<Branch | null> {
  return prisma.branch.findFirst({
    where: { id: branchId, businessId, ...notDeleted() },
  });
}

export async function updateBranchStatus(
  branchId: string,
  businessId: string,
  status: BranchStatus,
): Promise<Branch | null> {
  const branch = await getBranchById(branchId, businessId);
  if (!branch) return null;

  return prisma.branch.update({
    where: { id: branchId },
    data: { status },
  });
}
