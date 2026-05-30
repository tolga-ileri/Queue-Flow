import { formatWaitTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

type TicketStatsGridProps = {
  ticketNumber: string;
  waitingAhead: number;
  estimatedWaitMinutes: number | null;
  currentlyCalled: string | null;
  queueStatus: string;
  className?: string;
};

export function TicketStatsGrid({
  ticketNumber,
  waitingAhead,
  estimatedWaitMinutes,
  currentlyCalled,
  queueStatus,
  className,
}: TicketStatsGridProps) {
  return (
    <dl className={cn("grid grid-cols-2 gap-3", className)}>
      <StatCard label="Your ticket" value={ticketNumber} highlight />
      <StatCard label="Now serving" value={currentlyCalled ?? "—"} />
      <StatCard
        label="People ahead"
        value={waitingAhead === 0 ? "You're next!" : String(waitingAhead)}
      />
      <StatCard
        label="Est. wait"
        value={
          estimatedWaitMinutes != null ? formatWaitTime(estimatedWaitMinutes) : "—"
        }
      />
      <StatCard label="Queue status" value={queueStatus} className="col-span-2" />
    </dl>
  );
}

function StatCard({
  label,
  value,
  highlight,
  className,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-card rounded-lg border p-4",
        highlight && "border-primary/40 bg-primary/5",
        className,
      )}
    >
      <dt className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
        {label}
      </dt>
      <dd className={cn("mt-1 text-xl font-semibold tabular-nums", highlight && "text-primary")}>
        {value}
      </dd>
    </div>
  );
}
