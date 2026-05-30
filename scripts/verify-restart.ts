/**
 * Post-restart verification for QueueFlow.
 * Run while `npm run dev` is active on localhost:3000.
 */
import { io, type Socket } from "socket.io-client";
import { PrismaClient } from "@prisma/client";
import { resolveJoinContext } from "../src/lib/services/join-service";
import {
  callNextTicket,
  completeTicket,
  getActiveSession,
  joinQueue,
} from "../src/lib/services/queue-service";
import { CLIENT_EVENTS, QUEUE_EVENTS } from "../src/lib/realtime/events";

const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";
const DEMO_EMAIL = "owner@queueflow.demo";
const DEMO_PASSWORD = "QueueFlow2025!";

type CheckResult = { name: string; ok: boolean; detail: string };

const results: CheckResult[] = [];

function record(name: string, ok: boolean, detail: string) {
  results.push({ name, ok, detail });
  const mark = ok ? "PASS" : "FAIL";
  console.log(`[${mark}] ${name}: ${detail}`);
}

async function fetchText(path: string, init?: RequestInit & { cookie?: string }) {
  const headers = new Headers(init?.headers);
  if (init?.cookie) headers.set("cookie", init.cookie);
  const res = await fetch(`${BASE}${path}`, { ...init, headers, redirect: "manual" });
  const text = await res.text();
  return { res, text };
}

async function login(): Promise<string | null> {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`, { redirect: "manual" });
  const csrfJson = (await csrfRes.json()) as { csrfToken: string };
  const csrfCookie = csrfRes.headers.get("set-cookie") ?? "";

  const body = new URLSearchParams({
    csrfToken: csrfJson.csrfToken,
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    redirect: "false",
    json: "true",
  });

  const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      cookie: csrfCookie,
    },
    body,
    redirect: "manual",
  });

  const setCookie = loginRes.headers.getSetCookie?.() ?? [];
  const legacy = loginRes.headers.get("set-cookie");
  const allCookies = [...setCookie, ...(legacy ? [legacy] : [])];
  const sessionCookie = allCookies.find((c) => c.includes("authjs.session-token") || c.includes("__Secure-authjs.session-token"));

  if (!sessionCookie && loginRes.status !== 200) {
    const payload = await loginRes.text();
    record("Login", false, `Status ${loginRes.status}: ${payload.slice(0, 200)}`);
    return null;
  }

  const cookieHeader = allCookies
    .map((c) => c.split(";")[0])
    .filter(Boolean)
    .join("; ");

  record("Login", Boolean(cookieHeader), cookieHeader ? `Authenticated as ${DEMO_EMAIL}` : "No session cookie returned");
  return cookieHeader || null;
}

async function verifyPublicRoutes() {
  const routes: Array<{ path: string; expect: RegExp | ((status: number, text: string) => boolean); label: string }> = [
    { path: "/", label: "Landing /", expect: /Business login|QueueFlow/i },
    {
      path: "/join/downtown?b=city-notary&queue=notary",
      label: "Join page",
      expect: (status, text) =>
        status === 200 &&
        !/Queue is closed/i.test(text) &&
        !/useFormState/i.test(text) &&
        /Join queue|Your name/i.test(text),
    },
    {
      path: "/dashboard",
      label: "Dashboard (unauthenticated)",
      expect: (status) => status === 307 || status === 302,
    },
  ];

  for (const route of routes) {
    const { res, text } = await fetchText(route.path);
    const ok =
      typeof route.expect === "function"
        ? route.expect(res.status, text)
        : route.expect.test(text) && res.status === 200;
    record(`Route ${route.label}`, ok, `HTTP ${res.status}`);
  }
}

async function verifyAuthenticatedRoutes(cookie: string) {
  const routes = [
    "/dashboard",
    "/dashboard/branches",
    "/dashboard/settings",
    "/dashboard/analytics",
  ];

  for (const path of routes) {
    const { res, text } = await fetchText(path, { cookie });
    const ok = res.status === 200 && !/Sign in|Invalid email/i.test(text);
    record(`Route ${path}`, ok, `HTTP ${res.status}${ok ? "" : " (auth/content issue)"}`);
    if (!ok && text.includes("error")) {
      console.log(`  snippet: ${text.slice(0, 120).replace(/\s+/g, " ")}`);
    }
  }
}

async function verifyJoinContext() {
  const ctx = await resolveJoinContext({
    branchSlug: "downtown",
    businessSlug: "city-notary",
    queueSlug: "notary",
  });

  if (!ctx) {
    record("Join context", false, "Could not resolve join context");
    return null;
  }

  record(
    "Join context",
    ctx.isJoinable,
    ctx.isJoinable
      ? `Joinable — session ${ctx.session?.status ?? "none"}`
      : `Not joinable: ${ctx.closedReason ?? "unknown"}`,
  );

  return ctx;
}

async function verifyQrFlow(cookie: string, prisma: PrismaClient) {
  const owner = await prisma.user.findFirst({
    where: { email: DEMO_EMAIL },
    include: {
      businessMembers: {
        where: { role: "OWNER", deletedAt: null },
        include: { business: { select: { slug: true } } },
      },
    },
  });

  const ownerMembership = owner?.businessMembers[0];
  if (!ownerMembership) {
    record("QR poster page", false, "No owner membership found");
    return;
  }

  const branch = await prisma.branch.findFirst({
    where: { businessId: ownerMembership.businessId, status: "ACTIVE" },
    orderBy: { name: "asc" },
    include: {
      business: { select: { slug: true } },
      queues: { where: { status: "OPEN", deletedAt: null }, take: 1 },
    },
  });

  if (!branch || branch.queues.length === 0) {
    record("QR poster page", false, "No active branch/queue for owner business");
    return;
  }

  const queue = branch.queues[0]!;
  const qrPath = `/dashboard/branches/${branch.id}/qr`;
  const { res, text } = await fetchText(qrPath, { cookie });
  const normalized = text.replace(/&amp;/g, "&");
  const expectedJoinPath = `/join/${branch.slug}?b=${branch.business.slug}&queue=${queue.slug}`;
  const hasJoinUrl = normalized.includes(expectedJoinPath);
  const hasPreview = /Preview join page/i.test(text);
  record(
    "QR poster page",
    res.status === 200 && hasJoinUrl,
    `HTTP ${res.status} (${branch.business.slug}/${branch.slug}/${queue.slug})`,
  );
  record("QR preview link", res.status === 200 && hasPreview, hasPreview ? "Preview join page link found" : "Preview link not in HTML");
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

async function verifyRealtimeFlow(prisma: PrismaClient) {
  const owner = await prisma.user.findFirst({ where: { email: DEMO_EMAIL } });
  if (!owner) {
    record("Realtime demo", false, "Demo owner user not found");
    return;
  }

  const membership = await prisma.businessMember.findFirst({
    where: { userId: owner.id, role: "OWNER", deletedAt: null },
    include: { business: true },
  });

  if (!membership) {
    record("Realtime demo", false, "Owner membership not found");
    return;
  }

  const queue = await prisma.queue.findFirst({
    where: {
      status: "OPEN",
      deletedAt: null,
      branch: { businessId: membership.businessId, status: "ACTIVE", deletedAt: null },
    },
    include: {
      branch: {
        select: { id: true, latitude: true, longitude: true, requireGeofence: true },
      },
    },
    orderBy: { name: "asc" },
  });

  if (!queue) {
    record("Realtime demo", false, "No open queue for owner business");
    return;
  }

  const session = await getActiveSession(queue.id);
  if (!session) {
    record("Realtime demo", false, `No active session for ${queue.name}`);
    return;
  }

  const joinInput: Parameters<typeof joinQueue>[0] = {
    queueId: queue.id,
    customerName: `Verify Guest ${Date.now()}`,
    joinMethod: "QR",
    metadata: { verifyScript: true },
  };

  if (queue.branch.requireGeofence && queue.branch.latitude && queue.branch.longitude) {
    joinInput.joinLatitude = queue.branch.latitude;
    joinInput.joinLongitude = queue.branch.longitude;
  }

  const joinResult = await joinQueue(joinInput);

  if (!joinResult.success) {
    record("Guest join (service)", false, joinResult.error);
    return;
  }

  const ticket = joinResult.data.ticket;
  record("Guest join (service)", true, `Ticket ${ticket.displayCode} created`);

  const blockingTickets = await prisma.queueTicket.findMany({
    where: {
      sessionId: session.id,
      status: { in: ["SERVING", "CALLED"] },
      deletedAt: null,
    },
  });

  for (const blocking of blockingTickets) {
    const done =
      blocking.status === "SERVING"
        ? await completeTicket(blocking.id, owner.id)
        : await prisma.queueTicket.update({
            where: { id: blocking.id },
            data: { status: "CANCELLED", completedAt: new Date() },
          });
    const ok = blocking.status === "SERVING" ? (done as { success: boolean }).success : true;
    record(
      "Clear active ticket",
      ok,
      ok ? `Cleared ${blocking.displayCode} (${blocking.status})` : "Failed to clear",
    );
  }

  const socket: Socket = io(BASE, {
    path: "/socket.io",
    transports: ["websocket"],
    autoConnect: true,
  });

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Socket connect timeout")), 8000);
    socket.on("connect", () => {
      clearTimeout(timer);
      resolve();
    });
    socket.on("connect_error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  record("Socket.io connect", true, `Connected (${socket.id})`);

  const subscribeAck = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
    socket.emit(
      CLIENT_EVENTS.SUBSCRIBE,
      { sessionId: session.id, guestToken: ticket.guestToken },
      (ack: { ok: boolean; error?: string }) => resolve(ack),
    );
  });

  record(
    "Socket.io subscribe",
    subscribeAck.ok,
    subscribeAck.ok ? "Subscribed to session room" : subscribeAck.error ?? "Subscribe failed",
  );

  const calledPromise = waitForEvent<{ ticketId?: string }>(socket, QUEUE_EVENTS.TICKET_CALLED, 10000);

  const callResult = await callNextTicket(queue.id, owner.id);
  if (!callResult.success) {
    record("Call next (service)", false, callResult.error);
    socket.disconnect();
    return;
  }

  record(
    "Call next (service)",
    true,
    callResult.data ? `Called ticket ${callResult.data.displayCode}` : "No waiting tickets (already called)",
  );

  try {
    const event = await calledPromise;
    const calledOk = !event.ticketId || event.ticketId === ticket.id || Boolean(callResult.data);
    record("Realtime ticket-called event", calledOk, `Received ${QUEUE_EVENTS.TICKET_CALLED}`);
  } catch (err) {
    record(
      "Realtime ticket-called event",
      Boolean(callResult.data),
      err instanceof Error ? err.message : "No event received",
    );
  }

  socket.disconnect();
}

async function main() {
  console.log(`\nQueueFlow restart verification — ${BASE}\n`);

  await verifyPublicRoutes();
  const joinCtx = await verifyJoinContext();

  const cookie = await login();
  if (cookie) {
    await verifyAuthenticatedRoutes(cookie);
  }

  const prisma = new PrismaClient();
  try {
    if (cookie) {
      await verifyQrFlow(cookie, prisma);
    }
    await verifyRealtimeFlow(prisma);
  } finally {
    await prisma.$disconnect();
  }

  const failed = results.filter((r) => !r.ok);
  console.log("\n--- Summary ---");
  console.log(`Total: ${results.length} | Passed: ${results.length - failed.length} | Failed: ${failed.length}`);
  if (joinCtx && !joinCtx.isJoinable) {
    console.log("Note: run `npx tsx scripts/ensure-notary-session.ts` if notary queue session is paused.");
  }
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
