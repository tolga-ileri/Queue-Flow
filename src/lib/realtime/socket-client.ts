"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

type StatusListener = (status: ConnectionStatus) => void;
const statusListeners = new Set<StatusListener>();

function notifyStatus(status: ConnectionStatus): void {
  statusListeners.forEach((listener) => listener(status));
}

export function onConnectionStatusChange(listener: StatusListener): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

/**
 * Returns a singleton Socket.io client connected to the custom server.
 * Uses same origin — the custom `server.ts` serves both Next.js and Socket.io.
 */
export function getSocket(): Socket {
  if (socket) return socket;

  const url = process.env.NEXT_PUBLIC_SOCKET_URL ?? undefined;

  socket = io(url, {
    path: "/socket.io",
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    timeout: 20_000,
    withCredentials: true,
  });

  socket.on("connect", () => notifyStatus("connected"));
  socket.io.on("reconnect_attempt", () => notifyStatus("reconnecting"));
  socket.io.on("reconnect", () => notifyStatus("connected"));
  socket.on("disconnect", (reason) => {
    notifyStatus(reason === "io client disconnect" ? "idle" : "disconnected");
  });
  socket.on("connect_error", () => notifyStatus("disconnected"));

  return socket;
}

export function connectSocket(): Socket {
  const s = getSocket();
  if (!s.connected) {
    notifyStatus("connecting");
    s.connect();
  }
  return s;
}

export function disconnectSocket(): void {
  if (socket?.connected) {
    socket.disconnect();
  }
  notifyStatus("idle");
}

export function getConnectionStatus(): ConnectionStatus {
  if (!socket) return "idle";
  if (socket.connected) return "connected";
  if (socket.active) return "reconnecting";
  return "disconnected";
}
