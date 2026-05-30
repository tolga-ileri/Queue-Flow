import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const CHART = {
  primary: "hsl(var(--primary))",
  muted: "hsl(var(--muted-foreground))",
  completed: "#10b981",
  cancelled: "#ef4444",
  joined: "hsl(var(--primary))",
  noShow: "#f59e0b",
  serving: "#3b82f6",
  waiting: "#94a3b8",
} as const;

export const STATUS_COLORS: Record<string, string> = {
  COMPLETED: CHART.completed,
  WAITING: CHART.waiting,
  CALLED: CHART.serving,
  SERVING: CHART.serving,
  CANCELLED: CHART.cancelled,
  NO_SHOW: CHART.noShow,
  SKIPPED: CHART.muted,
};

export function chartTooltipStyle() {
  return {
    backgroundColor: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "8px",
    fontSize: "12px",
  };
}

export function chartAxisProps() {
  return {
    tick: { fill: "hsl(var(--muted-foreground))", fontSize: 11 },
    axisLine: false as const,
    tickLine: false as const,
  };
}

export function ChartCard({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("bg-card min-w-0 overflow-hidden rounded-xl border shadow-sm", className)}>
      <div className="space-y-1 p-4 pb-2 sm:p-6">
        <h3 className="text-base leading-none font-semibold">{title}</h3>
        {description ? (
          <p className="text-muted-foreground text-sm">{description}</p>
        ) : null}
      </div>
      <div className="min-w-0 p-4 pt-2 sm:p-6 sm:pt-2">{children}</div>
    </div>
  );
}
