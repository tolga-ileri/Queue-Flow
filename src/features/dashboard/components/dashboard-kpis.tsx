import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type KpiCardProps = {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  accent?: string;
};

function KpiCard({ title, value, description, icon: Icon, accent }: KpiCardProps) {
  return (
    <Card className={cn("overflow-hidden border-0 shadow-sm", accent)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="bg-background/60 rounded-md p-1.5">
          <Icon className="size-4 opacity-80" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tracking-tight tabular-nums">{value}</div>
        {description ? (
          <p className="mt-1 text-xs opacity-80">{description}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

type DashboardKpisProps = {
  totalWaiting: number;
  activeSessions: number;
  servingNow: number;
  completedToday: number;
};

export function DashboardKpis({
  totalWaiting,
  activeSessions,
  servingNow,
  completedToday,
}: DashboardKpisProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        title="Waiting now"
        value={totalWaiting}
        description="Customers in line across all branches"
        icon={Users}
        accent="bg-sky-500/10 text-sky-950 dark:text-sky-50"
      />
      <KpiCard
        title="Active sessions"
        value={activeSessions}
        description="Queues currently open or paused"
        icon={Activity}
        accent="bg-violet-500/10 text-violet-950 dark:text-violet-50"
      />
      <KpiCard
        title="Serving now"
        value={servingNow}
        description="Called or in service"
        icon={Clock}
        accent="bg-amber-500/10 text-amber-950 dark:text-amber-50"
      />
      <KpiCard
        title="Completed today"
        value={completedToday}
        description="Tickets finished since midnight"
        icon={CheckCircle2}
        accent="bg-emerald-500/10 text-emerald-950 dark:text-emerald-50"
      />
    </div>
  );
}
