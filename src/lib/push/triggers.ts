import type { QueueSession, QueueTicket, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { buildPushMessage } from "@/lib/push/messages";
import { sendPushToTicket } from "@/lib/push/send";
import { getActiveSubscriptionsForSession } from "@/lib/push/subscription-service";
import type { PushNotificationKind } from "@/lib/push/types";
import { QUEUE_APPROACHING_AHEAD_THRESHOLD } from "@/lib/push/types";
import { NotificationRecipientType, NotificationStatus, NotificationType } from "@prisma/client";

type TicketPushMeta = {
  pushSent?: Partial<Record<PushNotificationKind, boolean>>;
};

function getTicketMeta(metadata: unknown): TicketPushMeta {
  if (!metadata || typeof metadata !== "object") return {};
  const pushSent = (metadata as TicketPushMeta).pushSent;
  return { pushSent: pushSent && typeof pushSent === "object" ? pushSent : {} };
}

async function markPushSent(ticketId: string, kind: PushNotificationKind): Promise<void> {
  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, ...notDeleted() },
    select: { metadata: true },
  });
  if (!ticket) return;

  const meta = getTicketMeta(ticket.metadata);
  const pushSent = { ...meta.pushSent, [kind]: true };

  await prisma.queueTicket.update({
    where: { id: ticketId },
    data: {
      metadata: {
        ...(typeof ticket.metadata === "object" && ticket.metadata ? ticket.metadata : {}),
        pushSent,
      } as Prisma.InputJsonValue,
    },
  });
}

async function wasPushSent(ticketId: string, kind: PushNotificationKind): Promise<boolean> {
  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, ...notDeleted() },
    select: { metadata: true },
  });
  if (!ticket) return true;
  return Boolean(getTicketMeta(ticket.metadata).pushSent?.[kind]);
}

async function logInAppNotification(input: {
  businessId: string;
  branchId: string;
  ticketId: string;
  body: string;
  subject: string;
}): Promise<void> {
  await prisma.notification.create({
    data: {
      businessId: input.businessId,
      branchId: input.branchId,
      ticketId: input.ticketId,
      recipientType: NotificationRecipientType.CUSTOMER,
      type: NotificationType.PUSH,
      status: NotificationStatus.SENT,
      subject: input.subject,
      body: input.body,
      sentAt: new Date(),
    },
  });
}

async function dispatchTicketPush(
  ticket: QueueTicket,
  kind: PushNotificationKind,
  extra?: { waitingAhead?: number },
): Promise<void> {
  if (await wasPushSent(ticket.id, kind)) return;

  const branch = await prisma.branch.findFirst({
    where: { id: ticket.branchId, ...notDeleted() },
    select: { name: true },
  });

  const branchName = branch?.name ?? "your location";
  const message = buildPushMessage(kind, {
    displayCode: ticket.displayCode,
    branchName,
    waitingAhead: extra?.waitingAhead,
  });

  const result = await sendPushToTicket(ticket.id, {
    kind,
    title: message.title,
    body: message.body,
    tag: message.tag,
    url: `/ticket/${ticket.id}`,
    ticketId: ticket.id,
  });

  if (result.skipped && result.reason === "VAPID keys not configured") {
    return;
  }

  if (result.sent > 0 || result.skipped) {
    await markPushSent(ticket.id, kind);
    await logInAppNotification({
      businessId: ticket.businessId,
      branchId: ticket.branchId,
      ticketId: ticket.id,
      subject: message.title,
      body: message.body,
    });
  }
}

/** Fire-and-forget wrapper — never throws into queue operations. */
export function triggerPushNotification(
  fn: () => Promise<void>,
  label: string,
): void {
  void fn().catch((error) => {
    console.warn(`[push] ${label} failed:`, error);
  });
}

export async function notifyTicketCalled(ticket: QueueTicket): Promise<void> {
  await dispatchTicketPush(ticket, "TICKET_CALLED");
}

export async function notifyQueueApproaching(
  ticketId: string,
  waitingAhead: number,
): Promise<void> {
  if (waitingAhead > QUEUE_APPROACHING_AHEAD_THRESHOLD) return;

  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, status: "WAITING", ...notDeleted() },
  });
  if (!ticket) return;

  await dispatchTicketPush(ticket, "QUEUE_APPROACHING", { waitingAhead });
}

export async function notifySessionQueuePaused(session: QueueSession): Promise<void> {
  const subscriptions = await getActiveSubscriptionsForSession(session.id);
  const ticketIds = [...new Set(subscriptions.map((s) => s.ticketId))];

  for (const ticketId of ticketIds) {
    const ticket = await prisma.queueTicket.findFirst({
      where: { id: ticketId, ...notDeleted() },
    });
    if (ticket && ["WAITING", "CALLED"].includes(ticket.status)) {
      await dispatchTicketPush(ticket, "QUEUE_PAUSED");
    }
  }
}

export async function notifySessionQueueResumed(session: QueueSession): Promise<void> {
  const subscriptions = await getActiveSubscriptionsForSession(session.id);
  const ticketIds = [...new Set(subscriptions.map((s) => s.ticketId))];

  for (const ticketId of ticketIds) {
    const ticket = await prisma.queueTicket.findFirst({
      where: { id: ticketId, ...notDeleted() },
    });
    if (ticket && ["WAITING", "CALLED"].includes(ticket.status)) {
      await dispatchTicketPush(ticket, "QUEUE_RESUMED");
    }
  }
}

export async function notifyWaitingPositionUpdates(
  session: QueueSession,
  updates: { ticketId: string; waitingAhead: number }[],
): Promise<void> {
  for (const update of updates) {
    if (update.waitingAhead <= QUEUE_APPROACHING_AHEAD_THRESHOLD) {
      await notifyQueueApproaching(update.ticketId, update.waitingAhead);
    }
  }
}
