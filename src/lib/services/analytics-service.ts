import type { TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import {
  average,
  buildDateKeys,
  formatDateKey,
  hourLabel,
  minutesBetween,
  ratePercent,
  resolveDateRange,
  type AnalyticsDateRangeInput,
  type ResolvedDateRange,
} from "@/lib/analytics/aggregations";

export type DailyVolumePoint = {
  date: string;
  joined: number;
  completed: number;
  cancelled: number;
};

export type PeakHourPoint = {
  hour: number;
  label: string;
  joins: number;
  completions: number;
};

export type StatusDistributionPoint = {
  status: TicketStatus;
  label: string;
  count: number;
};

export type BranchPerformanceRow = {
  branchId: string;
  branchName: string;
  joined: number;
  completed: number;
  cancelled: number;
  noShow: number;
  avgWaitMinutes: number | null;
  abandonmentRate: number | null;
};

export type StaffPerformanceRow = {
  staffId: string;
  staffName: string;
  ticketsCalled: number;
  ticketsServed: number;
  avgServiceMinutes: number | null;
};

export type AnalyticsKpis = {
  avgWaitMinutes: number | null;
  avgServiceMinutes: number | null;
  completedCount: number;
  cancelledCount: number;
  noShowCount: number;
  skippedCount: number;
  joinedCount: number;
  completionRate: number | null;
  noShowRate: number | null;
  abandonmentRate: number | null;
  peakHourLabel: string | null;
};

export type AnalyticsReport = {
  range: ResolvedDateRange & { fromIso: string; toIso: string };
  kpis: AnalyticsKpis;
  dailyVolume: DailyVolumePoint[];
  peakHours: PeakHourPoint[];
  statusDistribution: StatusDistributionPoint[];
  branchComparison: BranchPerformanceRow[];
  staffPerformance: StaffPerformanceRow[];
  hasData: boolean;
};

const STATUS_LABELS: Record<TicketStatus, string> = {
  WAITING: "Waiting",
  CALLED: "Called",
  SERVING: "Serving",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
  SKIPPED: "Skipped",
};

const TERMINAL_ABANDONED: TicketStatus[] = ["CANCELLED", "NO_SHOW", "SKIPPED"];

type TicketRow = {
  id: string;
  branchId: string;
  status: TicketStatus;
  createdAt: Date;
  calledAt: Date | null;
  servingAt: Date | null;
  completedAt: Date | null;
  calledById: string | null;
  servedById: string | null;
};

export async function getAnalyticsReport(
  businessId: string,
  rangeInput: AnalyticsDateRangeInput = { days: 7 },
): Promise<AnalyticsReport> {
  const range = resolveDateRange(rangeInput);

  const tickets = await prisma.queueTicket.findMany({
    where: {
      businessId,
      createdAt: { gte: range.from, lte: range.to },
      ...notDeleted(),
    },
    select: {
      id: true,
      branchId: true,
      status: true,
      createdAt: true,
      calledAt: true,
      servingAt: true,
      completedAt: true,
      calledById: true,
      servedById: true,
    },
  });

  const branches = await prisma.branch.findMany({
    where: { businessId, ...notDeleted() },
    select: { id: true, name: true },
  });

  const staffIds = [
    ...new Set(
      tickets.flatMap((t) => [t.calledById, t.servedById].filter(Boolean) as string[]),
    ),
  ];

  const staffUsers =
    staffIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: staffIds }, ...notDeleted() },
          select: { id: true, name: true, email: true },
        })
      : [];

  const staffNameMap = new Map(
    staffUsers.map((u) => [u.id, u.name ?? u.email]),
  );

  const peakHours = computePeakHours(tickets);
  const statusDistribution = computeStatusDistribution(tickets);
  const branchComparison = computeBranchComparison(tickets, branches);
  const staffPerformance = computeStaffPerformance(tickets, staffNameMap);
  const kpis = {
    ...computeKpis(tickets),
    peakHourLabel: findPeakHourLabel(peakHours),
  };

  return {
    range: {
      ...range,
      fromIso: range.from.toISOString(),
      toIso: range.to.toISOString(),
    },
    kpis,
    dailyVolume: computeDailyVolume(tickets, range),
    peakHours,
    statusDistribution,
    branchComparison,
    staffPerformance,
    hasData: tickets.length > 0,
  };
}

function computeKpis(tickets: TicketRow[]): AnalyticsKpis {
  const joinedCount = tickets.length;
  const completedCount = tickets.filter((t) => t.status === "COMPLETED").length;
  const cancelledCount = tickets.filter((t) => t.status === "CANCELLED").length;
  const noShowCount = tickets.filter((t) => t.status === "NO_SHOW").length;
  const skippedCount = tickets.filter((t) => t.status === "SKIPPED").length;

  const waitSamples = tickets
    .filter((t) => t.calledAt)
    .map((t) => minutesBetween(t.createdAt, t.calledAt!));

  const completedWithTimes = tickets.filter((t) => t.status === "COMPLETED" && t.completedAt);
  const serviceSamples = completedWithTimes
    .map((t) => {
      const start = t.servingAt ?? t.calledAt;
      if (!start) return null;
      return minutesBetween(start, t.completedAt!);
    })
    .filter((v): v is number => v !== null && v >= 0);

  const abandoned = tickets.filter((t) => TERMINAL_ABANDONED.includes(t.status)).length;

  return {
    avgWaitMinutes: average(waitSamples),
    avgServiceMinutes: average(serviceSamples),
    completedCount,
    cancelledCount,
    noShowCount,
    skippedCount,
    joinedCount,
    completionRate: ratePercent(completedCount, joinedCount),
    noShowRate: ratePercent(noShowCount, joinedCount),
    abandonmentRate: ratePercent(abandoned, joinedCount),
    peakHourLabel: null,
  };
}

function findPeakHourLabel(hours: PeakHourPoint[]): string | null {
  const busiest = hours.reduce<(PeakHourPoint & { total: number }) | null>((best, hour) => {
    const total = hour.joins + hour.completions;
    if (total === 0) return best;
    if (!best || total > best.total) return { ...hour, total };
    return best;
  }, null);

  return busiest ? busiest.label : null;
}

function computeDailyVolume(tickets: TicketRow[], range: ResolvedDateRange): DailyVolumePoint[] {
  const keys = buildDateKeys(range.from, range.to);
  const map = new Map<string, DailyVolumePoint>(
    keys.map((date) => [date, { date, joined: 0, completed: 0, cancelled: 0 }]),
  );

  for (const ticket of tickets) {
    const joinKey = formatDateKey(ticket.createdAt);
    const joinRow = map.get(joinKey) ?? map.get(keys[0]!);
    if (joinRow) joinRow.joined += 1;

    if (ticket.status === "COMPLETED" && ticket.completedAt) {
      const key = formatDateKey(ticket.completedAt);
      const row = map.get(key);
      if (row) row.completed += 1;
    }

    if (["CANCELLED", "NO_SHOW", "SKIPPED"].includes(ticket.status)) {
      const endAt = ticket.completedAt ?? ticket.createdAt;
      const cancelKey = formatDateKey(endAt);
      const row = map.get(cancelKey) ?? map.get(joinKey);
      if (row) row.cancelled += 1;
    }
  }

  return keys.map((k) => map.get(k)!);
}

function computePeakHours(tickets: TicketRow[]): PeakHourPoint[] {
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: hourLabel(hour),
    joins: 0,
    completions: 0,
  }));

  for (const ticket of tickets) {
    hours[ticket.createdAt.getHours()]!.joins += 1;
    if (ticket.status === "COMPLETED" && ticket.completedAt) {
      hours[ticket.completedAt.getHours()]!.completions += 1;
    }
  }

  return hours;
}

function computeStatusDistribution(tickets: TicketRow[]): StatusDistributionPoint[] {
  const counts = new Map<TicketStatus, number>();

  for (const ticket of tickets) {
    counts.set(ticket.status, (counts.get(ticket.status) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([status, count]) => ({
      status,
      label: STATUS_LABELS[status],
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

function computeBranchComparison(
  tickets: TicketRow[],
  branches: { id: string; name: string }[],
): BranchPerformanceRow[] {
  return branches
    .map((branch) => {
      const branchTickets = tickets.filter((t) => t.branchId === branch.id);
      const joined = branchTickets.length;
      const completed = branchTickets.filter((t) => t.status === "COMPLETED").length;
      const cancelled = branchTickets.filter((t) => t.status === "CANCELLED").length;
      const noShow = branchTickets.filter((t) => t.status === "NO_SHOW").length;
      const abandoned = branchTickets.filter((t) =>
        TERMINAL_ABANDONED.includes(t.status),
      ).length;

      const waitSamples = branchTickets
        .filter((t) => t.calledAt)
        .map((t) => minutesBetween(t.createdAt, t.calledAt!));

      return {
        branchId: branch.id,
        branchName: branch.name,
        joined,
        completed,
        cancelled,
        noShow,
        avgWaitMinutes: average(waitSamples),
        abandonmentRate: ratePercent(abandoned, joined),
      };
    })
    .sort((a, b) => b.completed - a.completed);
}

function computeStaffPerformance(
  tickets: TicketRow[],
  staffNames: Map<string, string>,
): StaffPerformanceRow[] {
  const map = new Map<
    string,
    { called: number; served: number; serviceMinutes: number[] }
  >();

  for (const ticket of tickets) {
    if (ticket.calledById) {
      const row = map.get(ticket.calledById) ?? { called: 0, served: 0, serviceMinutes: [] };
      row.called += 1;
      map.set(ticket.calledById, row);
    }

    if (ticket.servedById) {
      const row = map.get(ticket.servedById) ?? { called: 0, served: 0, serviceMinutes: [] };
      row.served += 1;
      if (ticket.completedAt) {
        const start = ticket.servingAt ?? ticket.calledAt;
        if (start) {
          row.serviceMinutes.push(minutesBetween(start, ticket.completedAt));
        }
      }
      map.set(ticket.servedById, row);
    }
  }

  return [...map.entries()]
    .map(([staffId, stats]) => ({
      staffId,
      staffName: staffNames.get(staffId) ?? "Staff",
      ticketsCalled: stats.called,
      ticketsServed: stats.served,
      avgServiceMinutes: average(stats.serviceMinutes),
    }))
    .sort((a, b) => b.ticketsServed - a.ticketsServed);
}

// ---------------------------------------------------------------------------
// Legacy helpers (settings / team — unchanged)
// ---------------------------------------------------------------------------

export async function getBusinessSettings(businessId: string) {
  return prisma.business.findFirst({
    where: { id: businessId, ...notDeleted() },
    select: {
      id: true,
      name: true,
      slug: true,
      industry: true,
      subscriptionTier: true,
      settings: true,
      stripeCustomerId: true,
    },
  });
}

export async function getBusinessMembers(businessId: string) {
  return prisma.businessMember.findMany({
    where: { businessId, ...notDeleted() },
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
    },
    orderBy: { joinedAt: "asc" },
  });
}

export async function getPendingInvitations(businessId: string) {
  return prisma.staffInvitation.findMany({
    where: {
      businessId,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
}

/** @deprecated Use getAnalyticsReport */
export async function getAnalyticsSummary(businessId: string, periodDays = 7) {
  const report = await getAnalyticsReport(businessId, { days: periodDays });
  return {
    periodDays: report.range.days,
    ticketsJoined: report.kpis.joinedCount,
    ticketsCompleted: report.kpis.completedCount,
    ticketsCancelled: report.kpis.cancelledCount,
    avgWaitMinutes: report.kpis.avgWaitMinutes,
    qrScans: 0,
    dailyTickets: report.dailyVolume.map((d) => ({
      date: d.date,
      joined: d.joined,
      completed: d.completed,
    })),
    byBranch: report.branchComparison.map((b) => ({
      branchId: b.branchId,
      branchName: b.branchName,
      joined: b.joined,
      completed: b.completed,
    })),
  };
}

export type { AnalyticsDateRangeInput };
