import type { StaffPerformanceRow } from "@/lib/services/analytics-service";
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

type StaffPerformanceTableProps = {
  rows: StaffPerformanceRow[];
};

/** Staff performance table — ready for future drill-down and leaderboards. */
export function StaffPerformanceTable({ rows }: StaffPerformanceTableProps) {
  if (rows.length === 0) {
    return (
      <ChartCard title="Staff performance" description="Tickets called and served by team member">
        <AnalyticsEmptyState message="No staff-attributed ticket activity in this period." />
      </ChartCard>
    );
  }

  return (
    <ChartCard title="Staff performance" description="Tickets called and served by team member">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Staff</TableHead>
              <TableHead className="text-right">Called</TableHead>
              <TableHead className="text-right">Served</TableHead>
              <TableHead className="text-right">Avg. service</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.staffId}>
                <TableCell className="font-medium">{row.staffName}</TableCell>
                <TableCell className="text-right tabular-nums">{row.ticketsCalled}</TableCell>
                <TableCell className="text-right tabular-nums">{row.ticketsServed}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.avgServiceMinutes != null
                    ? formatWaitTime(row.avgServiceMinutes)
                    : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ChartCard>
  );
}
