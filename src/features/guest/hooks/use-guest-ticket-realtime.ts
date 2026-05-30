"use client";

import { useMemo } from "react";
import type { QueueTicket } from "@prisma/client";
import {
  useQueueRealtime,
  selectIsOffline,
} from "@/features/queues/hooks/use-queue-realtime";
import { useQueueStore } from "@/features/queues/stores/queue-store";
import type { GuestTicketView } from "@/lib/services/join-service";

type UseGuestTicketRealtimeOptions = {
  initial: GuestTicketView;
  guestToken: string;
};

export type GuestTicketLiveState = {
  ticket: QueueTicket;
  waitingAhead: number;
  currentlyCalled: QueueTicket | null;
  liveWaitingCount: number;
  connectionStatus: ReturnType<typeof useQueueRealtime>["connectionStatus"];
  syncError: string | null;
  sessionPaused: boolean;
  isOffline: boolean;
  progressPercent: number;
  queueStatusLabel: string;
};

export function useGuestTicketRealtime({
  initial,
  guestToken,
}: UseGuestTicketRealtimeOptions): GuestTicketLiveState {
  const store = useQueueRealtime({
    queueId: initial.queue.id,
    sessionId: initial.session.id,
    initialQueue: initial.queue,
    initialSession: initial.session,
    initialTickets: initial.currentlyCalled
      ? [initial.ticket, initial.currentlyCalled]
      : [initial.ticket],
    guestToken,
  });

  const isOffline = useQueueStore(selectIsOffline);

  const ticket =
    store.tickets.find((t) => t.id === initial.ticket.id) ?? initial.ticket;

  const currentlyCalled =
    store.tickets.find((t) => t.status === "CALLED" || t.status === "SERVING") ??
    initial.currentlyCalled;

  const waitingAhead = useMemo(() => {
    return store.tickets.filter(
      (t) => t.status === "WAITING" && t.position < ticket.position,
    ).length;
  }, [store.tickets, ticket.position]);

  const liveWaitingCount = store.tickets.filter((t) => t.status === "WAITING").length;

  const initialAhead = Math.max(initial.ticket.position - 1, 1);
  const progressPercent = useMemo(() => {
    if (ticket.status === "COMPLETED" || ticket.status === "SERVING") return 100;
    if (ticket.status === "CALLED") return 90;
    if (waitingAhead === 0) return 85;
    return Math.max(8, Math.round((1 - waitingAhead / initialAhead) * 80));
  }, [ticket.status, waitingAhead, initialAhead]);

  const queueStatusLabel = store.sessionPaused
    ? "Paused"
    : store.session?.status === "CLOSED"
      ? "Closed"
      : initial.queue.status === "OPEN"
        ? "Open"
        : "Closed";

  return {
    ticket,
    waitingAhead,
    currentlyCalled: currentlyCalled ?? null,
    liveWaitingCount,
    connectionStatus: store.connectionStatus,
    syncError: store.syncError,
    sessionPaused: store.sessionPaused,
    isOffline,
    progressPercent,
    queueStatusLabel,
  };
}
