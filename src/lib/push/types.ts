export type PushNotificationKind =
  | "QUEUE_APPROACHING"
  | "TICKET_CALLED"
  | "QUEUE_PAUSED"
  | "QUEUE_RESUMED";

export type PushPayload = {
  kind: PushNotificationKind;
  title: string;
  body: string;
  url: string;
  tag: string;
  ticketId?: string;
};

export type PushSubscribeInput = {
  ticketId: string;
  guestToken: string;
  subscription: {
    endpoint: string;
    expirationTime: number | null;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
  userAgent?: string;
};

/** Customers ahead threshold — notify when waitingAhead is at or below this value. */
export const QUEUE_APPROACHING_AHEAD_THRESHOLD = 2;
