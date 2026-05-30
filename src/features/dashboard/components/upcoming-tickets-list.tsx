"use client";

import type { QueueTicket } from "@prisma/client";
import { X } from "lucide-react";
import { formatWaitTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type UpcomingTicketsListProps = {
  tickets: QueueTicket[];
  onCancel: (ticket: QueueTicket) => void;
  isPending: boolean;
};

export function UpcomingTicketsList({
  tickets,
  onCancel,
  isPending,
}: UpcomingTicketsListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Up next</CardTitle>
        <CardDescription>Next customers in line</CardDescription>
      </CardHeader>
      <CardContent>
        {tickets.length === 0 ? (
          <p className="text-muted-foreground text-sm">No one waiting.</p>
        ) : (
          <ul className="space-y-2">
            {tickets.map((ticket, i) => (
              <li
                key={ticket.id}
                className="bg-muted/40 flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium tabular-nums">
                    {i + 1}. {ticket.displayCode}
                    <span className="text-muted-foreground font-normal">
                      {" "}
                      · {ticket.customerName ?? "Walk-in"}
                    </span>
                  </p>
                  {ticket.estimatedWaitMinutes != null ? (
                    <p className="text-muted-foreground text-xs">
                      ~{formatWaitTime(ticket.estimatedWaitMinutes)} wait
                    </p>
                  ) : null}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onCancel(ticket)}
                  disabled={isPending}
                  aria-label={`Cancel ${ticket.displayCode}`}
                >
                  <X className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
