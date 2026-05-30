import type { PushSubscription } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import type { PushSubscribeInput } from "@/lib/push/types";
import type { ApiResult } from "@/types";

export async function verifyGuestTicketAccess(
  ticketId: string,
  guestToken: string,
): Promise<boolean> {
  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, guestToken, ...notDeleted() },
    select: { id: true },
  });
  return Boolean(ticket);
}

export async function upsertPushSubscription(
  input: PushSubscribeInput,
): Promise<ApiResult<PushSubscription>> {
  const allowed = await verifyGuestTicketAccess(input.ticketId, input.guestToken);
  if (!allowed) {
    return { success: false, error: "Invalid ticket", code: "UNAUTHORIZED" };
  }

  const expiresAt =
    input.subscription.expirationTime != null
      ? new Date(input.subscription.expirationTime)
      : null;

  const subscription = await prisma.pushSubscription.upsert({
    where: { endpoint: input.subscription.endpoint },
    create: {
      ticketId: input.ticketId,
      endpoint: input.subscription.endpoint,
      p256dh: input.subscription.keys.p256dh,
      auth: input.subscription.keys.auth,
      userAgent: input.userAgent,
      expiresAt,
      isActive: true,
    },
    update: {
      ticketId: input.ticketId,
      p256dh: input.subscription.keys.p256dh,
      auth: input.subscription.keys.auth,
      userAgent: input.userAgent,
      expiresAt,
      isActive: true,
    },
  });

  return { success: true, data: subscription };
}

export async function deactivatePushSubscription(
  endpoint: string,
  ticketId: string,
  guestToken: string,
): Promise<ApiResult<void>> {
  const allowed = await verifyGuestTicketAccess(ticketId, guestToken);
  if (!allowed) {
    return { success: false, error: "Invalid ticket", code: "UNAUTHORIZED" };
  }

  await prisma.pushSubscription.updateMany({
    where: { endpoint, ticketId },
    data: { isActive: false },
  });

  return { success: true, data: undefined };
}

export async function getActiveSubscriptionsForTicket(
  ticketId: string,
): Promise<PushSubscription[]> {
  return prisma.pushSubscription.findMany({
    where: { ticketId, isActive: true },
  });
}

export async function getActiveSubscriptionsForSession(
  sessionId: string,
): Promise<PushSubscription[]> {
  return prisma.pushSubscription.findMany({
    where: {
      isActive: true,
      ticket: {
        sessionId,
        status: { in: ["WAITING", "CALLED", "SERVING"] },
        ...notDeleted(),
      },
    },
  });
}

export async function markSubscriptionUsed(id: string): Promise<void> {
  await prisma.pushSubscription.update({
    where: { id },
    data: { lastUsedAt: new Date() },
  });
}

export async function deactivateSubscription(id: string): Promise<void> {
  await prisma.pushSubscription.update({
    where: { id },
    data: { isActive: false },
  });
}
