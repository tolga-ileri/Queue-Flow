"use client";

import type { QueueTicket } from "@prisma/client";
import { formatWaitTime } from "@/lib/utils";
import { TicketStatusBadge } from "@/features/dashboard/components/status-badges";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQueueStore } from "@/features/queues/stores/queue-store";

type QueueTicketsTableProps = {
  onCancel: (ticket: QueueTicket) => void;
};

export function QueueTicketsTable({ onCancel }: QueueTicketsTableProps) {
  const tickets = useQueueStore((s) => s.tickets);

  const displayTickets = tickets.filter((t) =>
    ["WAITING", "CALLED", "SERVING"].includes(t.status),
  );
  const waitingCount = displayTickets.filter((t) => t.status === "WAITING").length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Live queue</CardTitle>
        <CardDescription>{waitingCount} waiting · realtime updates</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ticket</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden sm:table-cell">Wait</TableHead>
              <TableHead className="w-[80px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayTickets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center">
                  <div className="text-muted-foreground flex flex-col items-center gap-2 py-4">
                    <p className="text-sm font-medium">Queue is empty</p>
                    <p className="text-xs">Customers will appear here when they join via QR</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              displayTickets.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell className="font-medium tabular-nums">{ticket.displayCode}</TableCell>
                  <TableCell>{ticket.customerName ?? "—"}</TableCell>
                  <TableCell>
                    <TicketStatusBadge status={ticket.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground hidden tabular-nums sm:table-cell">
                    {ticket.estimatedWaitMinutes != null
                      ? formatWaitTime(ticket.estimatedWaitMinutes)
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {ticket.status === "WAITING" ? (
                      <Button variant="ghost" size="sm" onClick={() => onCancel(ticket)}>
                        Cancel
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
