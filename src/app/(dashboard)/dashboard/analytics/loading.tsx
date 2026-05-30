import { AnalyticsChartSkeleton } from "@/features/analytics/components/analytics-states";

export default function AnalyticsLoading() {
  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <AnalyticsChartSkeleton key={i} />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <AnalyticsChartSkeleton />
        <AnalyticsChartSkeleton />
        <AnalyticsChartSkeleton />
        <AnalyticsChartSkeleton />
      </div>
    </div>
  );
}
