export type ApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string };

export type PaginatedResult<T> = {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type {
  Business,
  Branch,
  Queue,
  QueueSession,
  QueueTicket,
  TicketHistory,
  Notification,
  QrCode,
  BusinessMember,
  User,
  BusinessRole,
  BranchStatus,
  QueueStatus,
  QueueSessionStatus,
  TicketStatus,
  NotificationType,
  NotificationStatus,
  JoinMethod,
  SubscriptionTier,
  AnalyticsEventType,
} from "@/lib/db";
