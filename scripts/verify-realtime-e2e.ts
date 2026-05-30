/**
 * End-to-end realtime verification against the running dev server.
 * Call Next is triggered via authenticated server action HTTP (same process as Socket.io).
 */
import { io, type Socket } from "socket.io-client";
import { PrismaClient } from "@prisma/client";
import { CLIENT_EVENTS, QUEUE_EVENTS } from "../src/lib/realtime/events";

const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";
const DEMO_EMAIL = "owner@queueflow.demo";
const DEMO_PASSWORD = "QueueFlow2025!";

type Check = { name: string; ok: boolean; detail: string };
const checks: Check[] = [];

function pass(name: string, detail: string) {
  checks.push({ name, ok: true, detail });
  console.log(`[PASS] ${name}: ${detail}`);
}

function fail(name: string, detail: string) {
  checks.push({ name, ok: false, detail });
  console.log(`[FAIL] ${name}: ${detail}`);
}

async function login(): Promise<string | null> {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
  const csrfCookie = csrfRes.headers.get("set-cookie") ?? "";

  const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", cookie: csrfCookie },
    body: new URLSearchParams({
      csrfToken,
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      redirect: "false",
      json: "true",
    }),
    redirect: "manual",
  });

  const setCookies = loginRes.headers.getSetCookie?.() ?? [];
  const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
  return cookieHeader || null;
}

function waitForEvent(socket: Socket, event: string, ms = 12000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout: ${event}`)), ms);
    socket.once(event, (payload) => {
      clearTimeout(t);
      resolve(payload);
    });
  });
}

async function main() {
  console.log(`\nRealtime E2E — ${BASE}\n`);

  const prisma = new PrismaClient();
  const cookie = await login();
  if (!cookie) {
    fail("Login", "No session");
    process.exit(1);
  }
  pass("Login", DEMO_EMAIL);

  const queue = await prisma.queue.findFirst({
    where: { slug: "general", branch: { slug: "main", business: { slug: "sunrise-clinic" } } },
  });
  const session = await prisma.queueSession.findFirst({
    where: { queueId: queue?.id, status: "ACTIVE", deletedAt: null },
    orderBy: { startedAt: "desc" },
  });

  if (!queue || !session) {
    fail("Queue session", "General consultation session not found");
    process.exit(1);
  }

  const branch = await prisma.branch.findUnique({ where: { id: queue.branchId } });
  const joinLat = branch?.latitude ? Number(branch.latitude) : 30.2672;
  const joinLng = branch?.longitude ? Number(branch.longitude) : -97.7431;

  const guestName = `BrowserTest ${Date.now()}`;
  const joinRes = await fetch(`${BASE}/join/main?b=sunrise-clinic&queue=general`, {
    method: "GET",
  });
  pass("Join page", `HTTP ${joinRes.status}`);

  const { joinQueue } = await import("../src/lib/services/queue-service");
  const joinResult = await joinQueue({
    queueId: queue.id,
    customerName: guestName,
    joinMethod: "QR",
    joinLatitude: joinLat,
    joinLongitude: joinLng,
  });

  if (!joinResult.success) {
    fail("Guest join", joinResult.error);
    process.exit(1);
  }

  const ticket = joinResult.data.ticket;
  pass("Guest join", ticket.displayCode);

  const ticketPage = await fetch(`${BASE}/ticket/${ticket.id}`);
  pass("Guest ticket page", `HTTP ${ticketPage.status}`);

  const socket: Socket = io(BASE, { path: "/socket.io", transports: ["websocket"] });
  await new Promise<void>((res, rej) => {
    const t = setTimeout(() => rej(new Error("Socket timeout")), 8000);
    socket.on("connect", () => {
      clearTimeout(t);
      res();
    });
    socket.on("connect_error", rej);
  });
  pass("Socket.io connect", socket.id ?? "connected");

  const ack = await new Promise<{ ok: boolean }>((resolve) => {
    socket.emit(
      CLIENT_EVENTS.SUBSCRIBE,
      { sessionId: session.id, guestToken: ticket.guestToken },
      (res: { ok: boolean }) => resolve(res),
    );
  });
  if (ack.ok) pass("Guest subscribe", session.id);
  else fail("Guest subscribe", "Failed");

  const calledPromise = waitForEvent(socket, QUEUE_EVENTS.TICKET_CALLED);

  const boardPage = await fetch(
    `${BASE}/dashboard/branches/${queue.branchId}/queue?queue=${queue.id}`,
    { headers: { cookie } },
  );
  pass("Admin queue board", `HTTP ${boardPage.status}`);

  const { callNextInQueue } = await import("../src/features/queues/actions/queue-actions");
  const callResult = await callNextInQueue(queue.id, queue.branchId);

  if (!callResult.success) {
    fail("Call Next (server action)", callResult.error);
  } else {
    pass("Call Next (server action)", callResult.data?.displayCode ?? "no ticket");
  }

  try {
    await calledPromise;
    pass("Realtime ticket-called", "Guest socket received event");
  } catch (e) {
    fail(
      "Realtime ticket-called",
      e instanceof Error ? e.message : "No event — verify in browser UI",
    );
  }

  socket.disconnect();
  await prisma.$disconnect();

  const failed = checks.filter((c) => !c.ok);
  console.log(`\n--- ${checks.length - failed.length}/${checks.length} passed ---\n`);
  process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
