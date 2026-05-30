"use client";

import type { LucideIcon } from "lucide-react";
import {
  Clock,
  CheckCircle2,
  XCircle,
  UserX,
  Timer,
  TrendingDown,
  TrendingUp,
  Ticket,
  Sun,
} from "lucide-react";
import type { AnalyticsKpis } from "@/lib/services/analytics-service";
import { formatWaitTime } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type AnalyticsKpiGridProps = {
  kpis: AnalyticsKpis;
};

export function AnalyticsKpiGrid({ kpis }: AnalyticsKpiGridProps) {
  return (
    <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
      <KpiCard title="Total tickets" value={kpis.joinedCount} icon={Ticket} />
      <KpiCard title="Completed" value={kpis.completedCount} icon={CheckCircle2} />
      <KpiCard
        title="Completion rate"
        value={kpis.completionRate != null ? `${kpis.completionRate}%` : "—"}
        icon={TrendingUp}
      />
      <KpiCard title="Cancelled" value={kpis.cancelledCount} icon={XCircle} />
      <KpiCard title="No-shows" value={kpis.noShowCount} icon={UserX} />
      <KpiCard
        title="No-show rate"
        value={kpis.noShowRate != null ? `${kpis.noShowRate}%` : "—"}
        icon={UserX}
      />
      <KpiCard
        title="Avg. wait time"
        value={kpis.avgWaitMinutes != null ? formatWaitTime(kpis.avgWaitMinutes) : "—"}
        icon={Clock}
      />
      <KpiCard
        title="Avg. service time"
        value={kpis.avgServiceMinutes != null ? formatWaitTime(kpis.avgServiceMinutes) : "—"}
        icon={Timer}
      />
      <KpiCard
        title="Peak hour"
        value={kpis.peakHourLabel ?? "—"}
        icon={Sun}
        hint="Busiest hour by joins and completions"
      />
      <KpiCard
        title="Abandonment rate"
        value={kpis.abandonmentRate != null ? `${kpis.abandonmentRate}%` : "—"}
        icon={TrendingDown}
        hint="Cancelled, no-show, or skipped"
      />
    </div>
  );
}

function KpiCard({
  title,
  value,
  icon: Icon,
  hint,
}: {
  title: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="truncate text-sm font-medium">{title}</CardTitle>
        <Icon className="text-muted-foreground size-4 shrink-0" />
      </CardHeader>
      <CardContent>
        <p className="text-xl font-bold tabular-nums sm:text-2xl">{value}</p>
        {hint ? <p className="text-muted-foreground mt-1 text-xs leading-snug">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}
