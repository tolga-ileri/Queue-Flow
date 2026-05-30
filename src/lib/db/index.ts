export { prisma } from "@/lib/db/prisma";
export type { PrismaClient } from "@/lib/db/prisma";

export {
  Prisma,
  type Business,
  type Branch,
  type Queue,
  type QueueSession,
  type QueueTicket,
  type TicketHistory,
  type Notification,
  type QrCode,
  type BusinessMember,
  type User,
  BusinessRole,
  BranchStatus,
  QueueStatus,
  QueueSessionStatus,
  TicketStatus,
  NotificationType,
  NotificationStatus,
  NotificationRecipientType,
  JoinMethod,
  SubscriptionTier,
  AnalyticsEventType,
} from "@prisma/client";
