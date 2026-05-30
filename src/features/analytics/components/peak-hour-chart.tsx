"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PeakHourPoint } from "@/lib/services/analytics-service";
import {
  ChartCard,
  chartAxisProps,
  chartTooltipStyle,
} from "@/features/analytics/components/chart-theme";
import { AnalyticsEmptyState } from "@/features/analytics/components/analytics-states";

type PeakHourChartProps = {
  data: PeakHourPoint[];
};

export function PeakHourChart({ data }: PeakHourChartProps) {
  const hasActivity = data.some((h) => h.joins > 0 || h.completions > 0);

  return (
    <ChartCard title="Peak hours" description="Busiest times by join and completion volume" className="min-w-0">
      {!hasActivity ? (
        <AnalyticsEmptyState message="Not enough ticket timestamps to show peak hours." />
      ) : (
        <div className="min-h-[240px] w-full min-w-0 sm:min-h-[280px]">
          <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
            <XAxis dataKey="label" {...chartAxisProps()} interval={2} />
            <YAxis {...chartAxisProps()} allowDecimals={false} width={32} />
            <Tooltip contentStyle={chartTooltipStyle()} />
            <Legend />
            <Bar dataKey="joins" name="Joins" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            <Bar dataKey="completions" name="Completions" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
