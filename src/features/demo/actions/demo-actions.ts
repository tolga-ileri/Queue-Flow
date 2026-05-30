"use server";

import { simulateDemoCustomerJoin } from "@/lib/services/queue-service";
import { requireAuth } from "@/lib/auth/session";
import { assertQueueOperator } from "@/features/queues/lib/auth-guard";
import { getQueueBoard } from "@/lib/services/queue-service";
import type { ApiResult } from "@/types";
import type { QueueTicket } from "@prisma/client";

export async function triggerDemoJoin(
  queueId: string,
  _branchId: string,
): Promise<ApiResult<{ ticket: QueueTicket; displayCode: string }>> {
  const session = await requireAuth();
  const board = await getQueueBoard(queueId);
  if (!board.success) return board;

  const denied = assertQueueOperator(session, board.data.businessId);
  if (denied) return denied as ApiResult<{ ticket: QueueTicket; displayCode: string }>;

  const result = await simulateDemoCustomerJoin(queueId);
  if (!result.success) return result;

  return {
    success: true,
    data: {
      ticket: result.data.ticket,
      displayCode: result.data.ticket.displayCode,
    },
  };
}
