import { BarChart3 } from "lucide-react";

export function AnalyticsEmptyState({ message }: { message?: string }) {
  return (
    <div className="text-muted-foreground flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-8 text-center">
      <BarChart3 className="size-10 opacity-40" />
      <p className="text-sm font-medium">No data for this period</p>
      <p className="max-w-sm text-xs">
        {message ??
          "Queue activity will appear here once customers join and tickets are processed. Use demo mode on the queue board or complete tickets to build history."}
      </p>
    </div>
  );
}

export function AnalyticsChartSkeleton() {
  return (
    <div className="bg-muted/40 min-h-[220px] animate-pulse rounded-lg" />
  );
}
