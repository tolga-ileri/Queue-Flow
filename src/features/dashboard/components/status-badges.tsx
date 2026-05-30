import type { TicketStatus } from "@prisma/client";
import type { BranchStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";

const TICKET_STATUS: Record<
  TicketStatus,
  { label: string; variant: "success" | "warning" | "secondary" | "destructive" | "outline" }
> = {
  WAITING: { label: "Waiting", variant: "secondary" },
  CALLED: { label: "Called", variant: "success" },
  SERVING: { label: "Serving", variant: "success" },
  COMPLETED: { label: "Completed", variant: "outline" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
  NO_SHOW: { label: "No-show", variant: "destructive" },
  SKIPPED: { label: "Skipped", variant: "outline" },
};

export function TicketStatusBadge({ status }: { status: TicketStatus | string }) {
  const config = TICKET_STATUS[status as TicketStatus] ?? {
    label: status,
    variant: "outline" as const,
  };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

const STATUS_VARIANT: Record<
  BranchStatus,
  "success" | "warning" | "destructive" | "secondary"
> = {
  ACTIVE: "success",
  INACTIVE: "secondary",
  MAINTENANCE: "warning",
  CLOSED: "destructive",
};

const STATUS_LABEL: Record<BranchStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  MAINTENANCE: "Maintenance",
  CLOSED: "Closed",
};

export function BranchStatusBadge({ status }: { status: BranchStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function QueueStatusBadge({ status }: { status: string }) {
  const variant =
    status === "OPEN" ? "success" : status === "PAUSED" ? "warning" : "secondary";
  return <Badge variant={variant}>{status}</Badge>;
}

export function SessionStatusBadge({ paused }: { paused: boolean }) {
  return paused ? (
    <Badge variant="warning">Paused</Badge>
  ) : (
    <Badge variant="success">Live</Badge>
  );
}
