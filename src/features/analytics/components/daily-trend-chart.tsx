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
import type { DailyVolumePoint } from "@/lib/services/analytics-service";
import { formatShortDate } from "@/lib/format";
import {
  ChartCard,
  chartAxisProps,
  chartTooltipStyle,
} from "@/features/analytics/components/chart-theme";
import { AnalyticsEmptyState } from "@/features/analytics/components/analytics-states";

type DailyTrendChartProps = {
  data: DailyVolumePoint[];
  ticketsInRange?: number;
};

const CHART_COLORS = {
  joined: "#0ea5e9",
  completed: "#10b981",
  cancelled: "#ef4444",
};

export function DailyTrendChart({ data, ticketsInRange = 0 }: DailyTrendChartProps) {
  const hasActivity = data.some((d) => d.joined > 0 || d.completed > 0 || d.cancelled > 0);
  const showEmpty = !hasActivity && ticketsInRange === 0;

  const chartData = data.map((d) => ({
    ...d,
    label: formatShortDate(d.date),
  }));

  return (
    <ChartCard
      title="Daily queue volume"
      description="Tickets joined, completed, and cancelled per day"
      className="min-w-0 lg:col-span-2"
    >
      {showEmpty ? (
        <AnalyticsEmptyState message="No ticket activity in this date range. Expand the range or process more tickets to see daily trends." />
      ) : !hasActivity && ticketsInRange > 0 ? (
        <AnalyticsEmptyState message="Tickets exist in this range but no daily breakdown is available yet. Try a wider date range." />
      ) : (
        <div className="min-h-[240px] w-full min-w-0 sm:min-h-[280px]">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
              <XAxis
                dataKey="label"
                {...chartAxisProps()}
                interval="preserveStartEnd"
                tick={{ fontSize: 10 }}
              />
              <YAxis {...chartAxisProps()} allowDecimals={false} width={28} />
              <Tooltip contentStyle={chartTooltipStyle()} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="joined" name="Joined" fill={CHART_COLORS.joined} radius={[4, 4, 0, 0]} />
              <Bar dataKey="completed" name="Completed" fill={CHART_COLORS.completed} radius={[4, 4, 0, 0]} />
              <Bar dataKey="cancelled" name="Cancelled" fill={CHART_COLORS.cancelled} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
