"use client";

import { Clock, Hourglass, Users } from "lucide-react";
import { formatWaitTime } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

type WaitingStatsCardsProps = {
  waitingCount: number;
  avgServiceMinutes: number;
  sessionStatus: string;
};

export function WaitingStatsCards({
  waitingCount,
  avgServiceMinutes,
  sessionStatus,
}: WaitingStatsCardsProps) {
  const estClearMinutes = waitingCount * avgServiceMinutes;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <MiniStat
        icon={Users}
        label="Waiting"
        value={String(waitingCount)}
      />
      <MiniStat
        icon={Clock}
        label="Avg. service"
        value={formatWaitTime(avgServiceMinutes)}
      />
      <MiniStat
        icon={Hourglass}
        label="Est. clear time"
        value={waitingCount > 0 ? formatWaitTime(estClearMinutes) : "—"}
        hint={sessionStatus === "PAUSED" ? "Queue paused" : undefined}
      />
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Icon className="text-muted-foreground size-5" />
        </div>
        <div>
          <p className="text-muted-foreground text-xs">{label}</p>
          <p className="text-lg font-semibold tabular-nums">{value}</p>
          {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}
