"use client";

import { queueConnectionManager } from "@/lib/realtime/connection-manager";
import { createQueueEventHandlers, snapshotToStoreData } from "@/lib/realtime/queue-sync";
import {
  connectSocket,
  getSocket,
  onConnectionStatusChange,
  type ConnectionStatus,
} from "@/lib/realtime/socket-client";
import type { SubscribePayload } from "@/lib/realtime/types";
import type { QueueStoreActions, QueueStoreState } from "@/features/queues/stores/queue-store";

type StoreApi = QueueStoreState & QueueStoreActions;

/**
 * High-level service wiring Socket.io ↔ Zustand queue store.
 * One instance per session subscription.
 */
export class QueueRealtimeService {
  private sessionId: string;
  private store: StoreApi;
  private guestToken?: string;
  private socketHandlers: Record<string, (data: unknown) => void> = {};
  private unsubStatus: (() => void) | null = null;
  private unsubConnect: (() => void) | null = null;
  private active = false;

  constructor(sessionId: string, store: StoreApi, guestToken?: string) {
    this.sessionId = sessionId;
    this.store = store;
    this.guestToken = guestToken;
  }

  async start(): Promise<void> {
    if (this.active) return;
    this.active = true;

    const handlers = createQueueEventHandlers(this.sessionId, {
      onJoined: (ticket) => this.store.applyTicketInsert(ticket),
      onUpdated: (snapshot) => {
        const data = snapshotToStoreData(snapshot);
        this.store.applySnapshot(data.queue, data.session, data.tickets);
      },
      onTicketCalled: (ticket) => this.store.applyTicketUpdate(ticket, { removeIfInactive: false }),
      onTicketCompleted: (ticket) => this.store.applyTicketUpdate(ticket, { removeIfInactive: true }),
      onTicketCancelled: (ticket) => this.store.applyTicketUpdate(ticket, { removeIfInactive: true }),
      onPaused: () => this.store.setSessionPaused(true),
      onResumed: () => this.store.setSessionPaused(false),
      onPositionChanged: (payload) => this.store.applyPositionUpdates(payload.updates),
    });

    this.socketHandlers = Object.fromEntries(
      Object.entries(handlers).map(([event, handler]) => [event, handler as (data: unknown) => void]),
    );
    const socket = connectSocket();

    for (const [event, handler] of Object.entries(handlers)) {
      socket.on(event, handler);
    }

    this.unsubStatus = onConnectionStatusChange((status) => {
      this.store.setConnectionStatus(status);
    });

    this.unsubConnect = () => {
      socket.io.off("reconnect", this.onReconnect);
    };
    socket.io.on("reconnect", this.onReconnect);

    const payload: SubscribePayload = {
      sessionId: this.sessionId,
      guestToken: this.guestToken,
    };

    const ack = await queueConnectionManager.subscribe(payload);
    if (ack.ok) {
      const data = snapshotToStoreData(ack.snapshot);
      this.store.applySnapshot(data.queue, data.session, data.tickets);
      this.store.setConnectionStatus("connected");
    } else {
      this.store.setConnectionStatus("disconnected");
      this.store.setSyncError(ack.error);
    }
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;

    const socket = getSocket();
    for (const [event, handler] of Object.entries(this.socketHandlers)) {
      socket.off(event, handler);
    }

    this.unsubStatus?.();
    this.unsubConnect?.();
    queueConnectionManager.unsubscribe(this.sessionId);
    this.store.setConnectionStatus("idle");
  }

  private onReconnect = async (): Promise<void> => {
    this.store.setConnectionStatus("reconnecting");
    const acks = await queueConnectionManager.resubscribeAll();
    for (const ack of acks) {
      if (ack.ok) {
        const data = snapshotToStoreData(ack.snapshot);
        this.store.applySnapshot(data.queue, data.session, data.tickets);
      } else if (ack.error) {
        this.store.setSyncError(ack.error);
      }
    }
    this.store.setConnectionStatus("connected");
  };
}

export type { ConnectionStatus };
