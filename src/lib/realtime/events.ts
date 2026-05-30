/**
 * QueueFlow Socket.io event names.
 * Convention: `queue:{action}` — server → client broadcasts only.
 * Client → server uses `queue:subscribe` / `queue:unsubscribe`.
 */
export const QUEUE_EVENTS = {
  /** Emitted when a customer joins the queue (new ticket). */
  JOINED: "queue:joined",
  /** Full or partial queue board snapshot. Sent on subscribe/reconnect. */
  UPDATED: "queue:updated",
  /** A waiting ticket was called by staff. */
  TICKET_CALLED: "queue:ticket-called",
  /** A ticket was marked completed. */
  TICKET_COMPLETED: "queue:ticket-completed",
  /** A ticket was cancelled or marked no-show. */
  TICKET_CANCELLED: "queue:ticket-cancelled",
  /** Queue session was paused by staff. */
  PAUSED: "queue:paused",
  /** Queue session was resumed. */
  RESUMED: "queue:resumed",
  /** Waiting positions / estimated wait times changed. */
  POSITION_CHANGED: "queue:position-changed",
} as const;

/** Client → server control events. */
export const CLIENT_EVENTS = {
  SUBSCRIBE: "queue:subscribe",
  UNSUBSCRIBE: "queue:unsubscribe",
  REQUEST_SYNC: "queue:request-sync",
} as const;

export type QueueServerEvent = (typeof QUEUE_EVENTS)[keyof typeof QUEUE_EVENTS];
export type QueueClientEvent = (typeof CLIENT_EVENTS)[keyof typeof CLIENT_EVENTS];
