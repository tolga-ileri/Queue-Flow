"use client";

import { Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { GuestTicketSkeleton } from "@/features/guest/components/guest-ticket-skeleton";
import { fetchGuestTicketStatus } from "@/features/guest/actions/guest-actions";
import type { GuestTicketView as GuestTicketData } from "@/lib/services/join-service";
import { resolveGuestToken } from "@/features/guest/lib/persistence";
import { useGuestTicketRealtime } from "@/features/guest/hooks/use-guest-ticket-realtime";
import { QueueProgressBar } from "@/features/guest/components/queue-progress-bar";
import { TicketStatsGrid } from "@/features/guest/components/ticket-stats-grid";
import {
  GuestConnectionBanner,
  GuestErrorState,
  QueuePausedBanner,
  TicketCancelledState,
  TicketCompletedState,
  TicketExpiredState,
} from "@/features/guest/components/guest-states";
import { PushNotificationPrompt } from "@/features/guest/components/push-notification-prompt";
import { formatWaitTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

type GuestTicketPageClientProps = {
  ticketId: string;
  branchId?: string;
};

export function GuestTicketPageClient({ ticketId, branchId }: GuestTicketPageClientProps) {
  const [initial, setInitial] = useState<GuestTicketData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = resolveGuestToken(ticketId, branchId);
    if (!token) {
      setError("We couldn't find your ticket on this device. Scan the QR code again to rejoin.");
      setLoading(false);
      return;
    }

    setGuestToken(token);

    void fetchGuestTicketStatus(ticketId, token).then((result) => {
      if (!result.success) {
        setError(result.error);
      } else {
        setInitial(result.data);
      }
      setLoading(false);
    });
  }, [ticketId, branchId]);

  if (loading) {
    return <GuestTicketSkeleton />;
  }

  if (error || !initial || !guestToken) {
    return (
      <GuestErrorState
        title="Ticket unavailable"
        message={error ?? "Unable to load your ticket."}
      />
    );
  }

  return <GuestTicketLive initial={initial} guestToken={guestToken} />;
}

function GuestTicketLive({
  initial,
  guestToken,
}: {
  initial: GuestTicketData;
  guestToken: string;
}) {
  const live = useGuestTicketRealtime({ initial, guestToken });

  if (live.ticket.status === "CANCELLED" || live.ticket.status === "NO_SHOW") {
    return <TicketCancelledState />;
  }

  if (
    initial.ticketState === "completed" ||
    live.ticket.status === "COMPLETED"
  ) {
    return (
      <div className="mx-auto w-full max-w-md space-y-6 px-4 py-8">
        <CalledHero
          displayCode={live.ticket.displayCode}
          subtitle="You're all done — thank you!"
          variant="completed"
        />
        <TicketCompletedState branchName={initial.branch.name} />
      </div>
    );
  }

  if (
    initial.ticketState === "expired" ||
    initial.ticketState === "cancelled" ||
    initial.session.status === "CLOSED"
  ) {
    return <TicketExpiredState branchName={initial.branch.name} />;
  }

  const isCalled = live.ticket.status === "CALLED" || live.ticket.status === "SERVING";

  return (
    <div className="mx-auto w-full max-w-md space-y-6 px-4 py-6 pb-12">
      <GuestConnectionBanner isOffline={live.isOffline} />

      <PushNotificationPrompt ticketId={initial.ticket.id} guestToken={guestToken} />

      {live.sessionPaused ? <QueuePausedBanner /> : null}

      <CalledHero
        displayCode={live.ticket.displayCode}
        subtitle={
          isCalled
            ? "Please proceed to the service counter"
            : live.waitingAhead === 0
              ? "You're next in line!"
              : `${live.waitingAhead} ahead · ~${formatWaitTime(live.ticket.estimatedWaitMinutes ?? 0)} wait`
        }
        variant={isCalled ? "called" : "waiting"}
      />

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Your progress</span>
          <span className="font-medium">{live.progressPercent}%</span>
        </div>
        <QueueProgressBar percent={live.progressPercent} />
      </div>

      <TicketStatsGrid
        ticketNumber={live.ticket.displayCode}
        waitingAhead={live.waitingAhead}
        estimatedWaitMinutes={live.ticket.estimatedWaitMinutes}
        currentlyCalled={live.currentlyCalled?.displayCode ?? null}
        queueStatus={live.queueStatusLabel}
      />

      <p className="text-muted-foreground text-center text-xs">
        Live updates · No refresh needed
      </p>
    </div>
  );
}

function CalledHero({
  displayCode,
  subtitle,
  variant,
}: {
  displayCode: string;
  subtitle: string;
  variant: "waiting" | "called" | "completed";
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-2xl border px-6 py-10 text-center",
        variant === "called" && "border-primary bg-primary/5",
        variant === "completed" && "border-green-500/40 bg-green-500/5",
      )}
    >
      <Ticket
        className={cn(
          "mb-3 size-8",
          variant === "called" ? "text-primary" : "text-muted-foreground",
        )}
      />
      <p className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
        Your ticket
      </p>
      <p className="text-primary mt-1 text-5xl font-bold tracking-tight tabular-nums">
        {displayCode}
      </p>
      <p className="text-muted-foreground mt-3 text-sm">{subtitle}</p>
    </div>
  );
}
