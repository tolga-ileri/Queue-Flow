"use client";

import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { StatusDistributionPoint } from "@/lib/services/analytics-service";
import {
  ChartCard,
  STATUS_COLORS,
  chartTooltipStyle,
} from "@/features/analytics/components/chart-theme";
import { AnalyticsEmptyState } from "@/features/analytics/components/analytics-states";

type StatusDistributionChartProps = {
  data: StatusDistributionPoint[];
};

export function StatusDistributionChart({ data }: StatusDistributionChartProps) {
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <ChartCard title="Ticket status" description="Distribution of ticket outcomes in range" className="min-w-0">
      {total === 0 ? (
        <AnalyticsEmptyState />
      ) : (
        <div className="min-h-[240px] w-full min-w-0 sm:min-h-[280px]">
          <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={95}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "#94a3b8"} />
              ))}
            </Pie>
            <Tooltip contentStyle={chartTooltipStyle()} />
            <Legend />
          </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
