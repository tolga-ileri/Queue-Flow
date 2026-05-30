import type { Server as SocketIOServer } from "socket.io";

const IO_KEY = Symbol.for("queueflow.socketio");

type GlobalWithIO = typeof globalThis & {
  [IO_KEY]?: SocketIOServer;
};

/**
 * Stores the Socket.io server instance on globalThis so Server Actions
 * and the custom HTTP server share the same broadcaster.
 */
export function setIO(io: SocketIOServer): void {
  (globalThis as GlobalWithIO)[IO_KEY] = io;
}

export function getIO(): SocketIOServer | null {
  return (globalThis as GlobalWithIO)[IO_KEY] ?? null;
}

export function requireIO(): SocketIOServer {
  const io = getIO();
  if (!io) {
    throw new Error("Socket.io server is not initialized. Run via `npm run dev` (custom server).");
  }
  return io;
}
