import webpush from "web-push";
import type { PushSubscription } from "@prisma/client";
import { clientEnv } from "@/lib/env";
import type { PushPayload } from "@/lib/push/types";
import {
  deactivateSubscription,
  getActiveSubscriptionsForTicket,
  markSubscriptionUsed,
} from "@/lib/push/subscription-service";
import { ensureWebPushConfigured } from "@/lib/push/vapid";

export type SendPushResult = {
  sent: number;
  failed: number;
  skipped: boolean;
  reason?: string;
};

export async function sendPushToSubscription(
  subscription: PushSubscription,
  payload: PushPayload,
): Promise<boolean> {
  if (!ensureWebPushConfigured()) {
    return false;
  }

  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
    );
    await markSubscriptionUsed(subscription.id);
    return true;
  } catch (error) {
    const statusCode =
      error && typeof error === "object" && "statusCode" in error
        ? (error as { statusCode: number }).statusCode
        : null;

    if (statusCode === 404 || statusCode === 410) {
      await deactivateSubscription(subscription.id);
    }

    console.warn("[push] delivery failed:", subscription.endpoint.slice(0, 48), error);
    return false;
  }
}

export async function sendPushToTicket(
  ticketId: string,
  payload: PushPayload,
): Promise<SendPushResult> {
  if (!ensureWebPushConfigured()) {
    return { sent: 0, failed: 0, skipped: true, reason: "VAPID keys not configured" };
  }

  const subscriptions = await getActiveSubscriptionsForTicket(ticketId);
  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, skipped: true, reason: "No active subscriptions" };
  }

  const fullPayload: PushPayload = {
    ...payload,
    url: payload.url.startsWith("http")
      ? payload.url
      : `${clientEnv.NEXT_PUBLIC_APP_URL}${payload.url}`,
  };

  let sent = 0;
  let failed = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      const ok = await sendPushToSubscription(sub, fullPayload);
      if (ok) sent += 1;
      else failed += 1;
    }),
  );

  return { sent, failed, skipped: false };
}
