import { NextResponse } from "next/server";
import { z } from "zod";
import { upsertPushSubscription } from "@/lib/push/subscription-service";

const subscribeSchema = z.object({
  ticketId: z.string().uuid(),
  guestToken: z.string().uuid(),
  subscription: z.object({
    endpoint: z.string().url(),
    expirationTime: z.number().nullable().optional(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
  }),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subscription payload" }, { status: 400 });
  }

  const userAgent = request.headers.get("user-agent") ?? undefined;

  const result = await upsertPushSubscription({
    ...parsed.data,
    subscription: {
      ...parsed.data.subscription,
      expirationTime: parsed.data.subscription.expirationTime ?? null,
    },
    userAgent,
  });

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }

  return NextResponse.json({ ok: true, id: result.data.id });
}

const unsubscribeSchema = z.object({
  ticketId: z.string().uuid(),
  guestToken: z.string().uuid(),
  endpoint: z.string().url(),
});

export async function DELETE(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = unsubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { deactivatePushSubscription } = await import("@/lib/push/subscription-service");
  const result = await deactivatePushSubscription(
    parsed.data.endpoint,
    parsed.data.ticketId,
    parsed.data.guestToken,
  );

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
