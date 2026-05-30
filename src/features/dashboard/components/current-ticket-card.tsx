import type { QueueTicket } from "@prisma/client";
import { Ticket } from "lucide-react";
import { formatWaitTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type CurrentTicketCardProps = {
  ticket: QueueTicket | null;
};

export function CurrentTicketCard({ ticket }: CurrentTicketCardProps) {
  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Ticket className="size-4" />
          Now serving
        </CardTitle>
        <CardDescription>Currently called or in service</CardDescription>
      </CardHeader>
      <CardContent>
        {ticket ? (
          <div className="space-y-2">
            <p className="text-primary text-4xl font-bold tracking-tight tabular-nums">
              {ticket.displayCode}
            </p>
            <p className="font-medium">{ticket.customerName ?? "Walk-in"}</p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{ticket.status}</Badge>
              {ticket.estimatedWaitMinutes != null ? (
                <Badge variant="secondary">
                  Est. {formatWaitTime(ticket.estimatedWaitMinutes)}
                </Badge>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">No ticket is being served right now.</p>
        )}
      </CardContent>
    </Card>
  );
}
