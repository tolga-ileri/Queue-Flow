"use client";

import type { Socket } from "socket.io-client";
import { CLIENT_EVENTS } from "@/lib/realtime/events";
import { connectSocket, getSocket } from "@/lib/realtime/socket-client";
import type { SubscribeAck, SubscribePayload } from "@/lib/realtime/types";

type SubscriptionKey = string;

/**
 * Client-side room subscription manager with ref-counting.
 * Prevents duplicate joins when multiple components subscribe to the same session.
 */
class QueueRealtimeConnectionManager {
  private static instance: QueueRealtimeConnectionManager | null = null;
  private refCounts = new Map<SubscriptionKey, number>();
  private activeSubscriptions = new Map<SubscriptionKey, SubscribePayload>();

  static getInstance(): QueueRealtimeConnectionManager {
    if (!QueueRealtimeConnectionManager.instance) {
      QueueRealtimeConnectionManager.instance = new QueueRealtimeConnectionManager();
    }
    return QueueRealtimeConnectionManager.instance;
  }

  private key(sessionId: string): SubscriptionKey {
    return sessionId;
  }

  async subscribe(payload: SubscribePayload): Promise<SubscribeAck> {
    const socket = connectSocket();
    const key = this.key(payload.sessionId);
    const current = this.refCounts.get(key) ?? 0;
    this.refCounts.set(key, current + 1);
    this.activeSubscriptions.set(key, payload);

    if (current > 0) {
      return this.requestSync(socket, payload);
    }

    return this.emitSubscribe(socket, payload);
  }

  unsubscribe(sessionId: string): void {
    const key = this.key(sessionId);
    const count = (this.refCounts.get(key) ?? 1) - 1;

    if (count <= 0) {
      this.refCounts.delete(key);
      this.activeSubscriptions.delete(key);
      const socket = getSocket();
      if (socket.connected) {
        socket.emit(CLIENT_EVENTS.UNSUBSCRIBE, { sessionId });
      }
      return;
    }

    this.refCounts.set(key, count);
  }

  /** Re-subscribe all active rooms after reconnect. Returns acks for snapshot refresh. */
  async resubscribeAll(): Promise<SubscribeAck[]> {
    const socket = connectSocket();
    const acks: SubscribeAck[] = [];
    for (const payload of this.activeSubscriptions.values()) {
      acks.push(await this.emitSubscribe(socket, payload));
    }
    return acks;
  }

  getActiveSubscriptions(): SubscribePayload[] {
    return [...this.activeSubscriptions.values()];
  }

  private emitSubscribe(socket: Socket, payload: SubscribePayload): Promise<SubscribeAck> {
    return new Promise((resolve) => {
      socket.emit(CLIENT_EVENTS.SUBSCRIBE, payload, (ack: SubscribeAck) => {
        resolve(ack ?? { ok: false, error: "No acknowledgement from server." });
      });
    });
  }

  private requestSync(socket: Socket, payload: SubscribePayload): Promise<SubscribeAck> {
    return new Promise((resolve) => {
      socket.emit(CLIENT_EVENTS.REQUEST_SYNC, payload, (ack: SubscribeAck) => {
        resolve(ack ?? { ok: false, error: "No acknowledgement from server." });
      });
    });
  }
}

export const queueConnectionManager = QueueRealtimeConnectionManager.getInstance();
