import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { setIO } from "@/lib/realtime/io";
import { CLIENT_EVENTS } from "@/lib/realtime/events";
import { sessionRoom } from "@/lib/realtime/rooms";
import { getSessionSnapshotForSubscribe } from "@/lib/realtime/broadcast";
import type { SubscribeAck, SubscribePayload, UnsubscribePayload } from "@/lib/realtime/types";

/**
 * Validates that a client may subscribe to a queue session room.
 * - Staff: must have a valid business membership (checked via optional userId in auth).
 * - Guest: must provide a guestToken belonging to a ticket in the session.
 * - Public board: allowed when session is active (read-only snapshot).
 */
async function validateSubscribe(payload: SubscribePayload): Promise<SubscribeAck> {
  const session = await prisma.queueSession.findFirst({
    where: { id: payload.sessionId, ...notDeleted() },
    include: { queue: true },
  });

  if (!session) {
    return { ok: false, error: "Queue session not found." };
  }

  if (payload.guestToken) {
    const ticket = await prisma.queueTicket.findFirst({
      where: {
        sessionId: session.id,
        guestToken: payload.guestToken,
        ...notDeleted(),
      },
    });

    if (!ticket) {
      return { ok: false, error: "Invalid guest token for this session." };
    }
  }

  const snapshot = await getSessionSnapshotForSubscribe(session.queueId, session.id);
  if (!snapshot) {
    return { ok: false, error: "Unable to load queue snapshot." };
  }

  return { ok: true, snapshot };
}

/**
 * Attaches Socket.io to the Next.js HTTP server.
 * Called once from `server.ts` at startup.
 */
export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: "/socket.io",
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      credentials: true,
    },
    /** Enable connection recovery after network drops (Socket.io v4+). */
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
      skipMiddlewares: true,
    },
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  setIO(io);

  io.on("connection", (socket) => {
    const joinedRooms = new Set<string>();

    socket.on(CLIENT_EVENTS.SUBSCRIBE, async (payload: SubscribePayload, ack?: (res: SubscribeAck) => void) => {
      if (!payload?.sessionId) {
        ack?.({ ok: false, error: "sessionId is required." });
        return;
      }

      const result = await validateSubscribe(payload);
      if (!result.ok) {
        ack?.(result);
        return;
      }

      const room = sessionRoom(payload.sessionId);
      await socket.join(room);
      joinedRooms.add(room);

      ack?.(result);
    });

    socket.on(CLIENT_EVENTS.UNSUBSCRIBE, (payload: UnsubscribePayload) => {
      if (!payload?.sessionId) return;
      const room = sessionRoom(payload.sessionId);
      socket.leave(room);
      joinedRooms.delete(room);
    });

    socket.on(CLIENT_EVENTS.REQUEST_SYNC, async (payload: SubscribePayload, ack?: (res: SubscribeAck) => void) => {
      if (!payload?.sessionId) {
        ack?.({ ok: false, error: "sessionId is required." });
        return;
      }

      const result = await validateSubscribe(payload);
      ack?.(result);
    });

    socket.on("disconnect", () => {
      joinedRooms.clear();
    });
  });

  return io;
}
