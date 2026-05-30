"use client";

import { useCallback, useState, useTransition } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { fetchAnalyticsReport } from "@/features/analytics/actions/analytics-actions";
import type { AnalyticsReport } from "@/lib/services/analytics-service";
import { AnalyticsKpiGrid } from "@/features/analytics/components/analytics-kpi-grid";
import { DailyTrendChart } from "@/features/analytics/components/daily-trend-chart";
import { PeakHourChart } from "@/features/analytics/components/peak-hour-chart";
import { StatusDistributionChart } from "@/features/analytics/components/status-distribution-chart";
import { BranchPerformanceTable } from "@/features/analytics/components/branch-performance-table";
import { StaffPerformanceTable } from "@/features/analytics/components/staff-performance-table";
import { AnalyticsEmptyState } from "@/features/analytics/components/analytics-states";
import { AnalyticsMetricsGuide } from "@/features/analytics/components/analytics-metrics-guide";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

const RANGE_OPTIONS = [
  { value: "7", label: "Last 7 days" },
  { value: "14", label: "Last 14 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
] as const;

type AnalyticsDashboardProps = {
  initialReport: AnalyticsReport;
  initialDays: number;
};

export function AnalyticsDashboard({ initialReport, initialDays }: AnalyticsDashboardProps) {
  const [report, setReport] = useState(initialReport);
  const [days, setDays] = useState(String(initialDays));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadRange = useCallback((nextDays: number) => {
    setError(null);
    startTransition(async () => {
      const result = await fetchAnalyticsReport({ days: nextDays });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setReport(result.data);
    });
  }, []);

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden md:space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-muted-foreground text-sm">{report.range.label}</p>
          <p className="text-muted-foreground text-xs tabular-nums">
            {report.kpis.joinedCount} tickets in range
          </p>
        </div>
        <div className="flex w-full min-w-0 items-end gap-2 sm:w-auto">
          {isPending ? (
            <Loader2 className="text-muted-foreground mb-2 size-4 shrink-0 animate-spin" />
          ) : null}
          <div className="min-w-0 flex-1 space-y-1 sm:flex-none">
            <Label htmlFor="analytics-range" className="text-xs">
              Date range
            </Label>
            <Select
              id="analytics-range"
              value={days}
              disabled={isPending}
              className="w-full min-w-0 sm:w-[160px]"
              onChange={(e) => {
                const next = e.target.value;
                setDays(next);
                loadRange(Number(next));
              }}
            >
              {RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {!report.hasData ? (
        <>
          <AnalyticsEmptyState />
          <AnalyticsMetricsGuide />
        </>
      ) : (
        <>
          <AnalyticsKpiGrid kpis={report.kpis} />

          <div className="grid min-w-0 gap-4 md:gap-6 lg:grid-cols-2">
            <DailyTrendChart data={report.dailyVolume} ticketsInRange={report.kpis.joinedCount} />
            <PeakHourChart data={report.peakHours} />
            <StatusDistributionChart data={report.statusDistribution} />
            <BranchPerformanceTable rows={report.branchComparison} />
            <StaffPerformanceTable rows={report.staffPerformance} />
          </div>

          <AnalyticsMetricsGuide />
        </>
      )}
    </div>
  );
}
