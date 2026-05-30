"use client";

import { useEffect, useRef } from "react";
import type { Queue, QueueSession, QueueTicket } from "@prisma/client";
import { QueueRealtimeService } from "@/lib/realtime/queue-realtime-service";
import { useQueueStore } from "@/features/queues/stores/queue-store";

type UseQueueRealtimeOptions = {
  queueId: string;
  sessionId: string;
  initialQueue: Queue;
  initialSession: QueueSession;
  initialTickets: QueueTicket[];
  guestToken?: string;
  enabled?: boolean;
};

type QueueRealtimeSnapshot = {
  connectionStatus: ReturnType<typeof useQueueStore.getState>["connectionStatus"];
  syncError: string | null;
  sessionPaused: boolean;
  tickets: QueueTicket[];
  session: QueueSession | null;
  queue: Queue | null;
};

/**
 * Subscribes to a queue session room via Socket.io and keeps the Zustand store in sync.
 */
export function useQueueRealtime({
  sessionId,
  initialQueue,
  initialSession,
  initialTickets,
  guestToken,
  enabled = true,
}: UseQueueRealtimeOptions): QueueRealtimeSnapshot {
  const hydratedSessionRef = useRef<string | null>(null);

  useEffect(() => {
    if (hydratedSessionRef.current === sessionId) return;
    hydratedSessionRef.current = sessionId;
    useQueueStore.getState().hydrate(initialQueue, initialSession, initialTickets);
    // Hydrate once per session — avoid re-running when SSR prop references change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    if (!enabled) return;

    const service = new QueueRealtimeService(
      sessionId,
      useQueueStore.getState(),
      guestToken,
    );
    void service.start();

    return () => {
      service.stop();
      hydratedSessionRef.current = null;
      useQueueStore.getState().reset();
    };
  }, [enabled, sessionId, guestToken]);

  const connectionStatus = useQueueStore((s) => s.connectionStatus);
  const syncError = useQueueStore((s) => s.syncError);
  const sessionPaused = useQueueStore((s) => s.sessionPaused);
  const tickets = useQueueStore((s) => s.tickets);
  const session = useQueueStore((s) => s.session);
  const queue = useQueueStore((s) => s.queue);

  return {
    connectionStatus,
    syncError,
    sessionPaused,
    tickets,
    session,
    queue,
  };
}

export {
  selectTickets,
  selectActiveTicket,
  selectIsOffline,
  selectQueuePosition,
  selectWaitingTickets,
} from "@/features/queues/stores/queue-store";
