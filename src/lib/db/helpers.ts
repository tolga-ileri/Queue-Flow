import { TicketStatus } from "@prisma/client";

export { isWithinGeofence, haversineDistanceMeters, isWithinRadius } from "@/lib/geofence/distance";
/** Default filter to exclude soft-deleted records. */
export function notDeleted(): { deletedAt: null } {
  return { deletedAt: null };
}
export function estimateWaitMinutes(position: number, avgServiceMinutes: number): number {
  return Math.max(0, (position - 1) * avgServiceMinutes);
}

/** Build a human-readable ticket display code. */
export function formatDisplayCode(prefix: string, ticketNumber: number): string {
  return `${prefix}-${String(ticketNumber).padStart(3, "0")}`;
}

/** Active ticket statuses used for live queue views and Socket.io broadcasts. */
export const ACTIVE_TICKET_STATUSES: TicketStatus[] = [
  TicketStatus.WAITING,
  TicketStatus.CALLED,
  TicketStatus.SERVING,
];

/** Roles allowed to operate a queue (call tickets, manage sessions). */
export const QUEUE_OPERATOR_ROLES = ["OWNER", "ADMIN", "MANAGER", "STAFF"] as const;

export type QueueOperatorRole = (typeof QUEUE_OPERATOR_ROLES)[number];

export function canOperateQueue(role: string): role is QueueOperatorRole {
  return (QUEUE_OPERATOR_ROLES as readonly string[]).includes(role);
}
