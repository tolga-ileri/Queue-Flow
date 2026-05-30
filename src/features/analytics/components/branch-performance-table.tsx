import type { BranchPerformanceRow } from "@/lib/services/analytics-service";
import { formatWaitTime } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChartCard } from "@/features/analytics/components/chart-theme";
import { AnalyticsEmptyState } from "@/features/analytics/components/analytics-states";

type BranchPerformanceTableProps = {
  rows: BranchPerformanceRow[];
};

export function BranchPerformanceTable({ rows }: BranchPerformanceTableProps) {
  const hasRows = rows.some((r) => r.joined > 0);

  return (
    <ChartCard
      title="Branch comparison"
      description="Performance by location — from live ticket records"
      className="min-w-0 lg:col-span-2"
    >
      {!hasRows ? (
        <AnalyticsEmptyState />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Branch</TableHead>
                <TableHead className="text-right">Joined</TableHead>
                <TableHead className="text-right">Completed</TableHead>
                <TableHead className="text-right">Cancelled</TableHead>
                <TableHead className="text-right">No-show</TableHead>
                <TableHead className="text-right">Avg. wait</TableHead>
                <TableHead className="text-right">Abandon %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.branchId}>
                  <TableCell className="font-medium">{row.branchName}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.joined}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.completed}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.cancelled}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.noShow}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.avgWaitMinutes != null ? formatWaitTime(row.avgWaitMinutes) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.abandonmentRate != null ? `${row.abandonmentRate}%` : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </ChartCard>
  );
}
