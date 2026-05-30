"use server";

import { revalidatePath } from "next/cache";
import {
  callNextTicket,
  cancelTicket,
  completeTicket,
  getQueueBoard,
  openQueueSession,
  pauseQueueSession,
  resumeQueueSession,
} from "@/lib/services/queue-service";
import { requireAuth } from "@/lib/auth/session";
import { assertQueueOperator } from "@/features/queues/lib/auth-guard";
import { getBranchById } from "@/lib/services/dashboard-service";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import {
  serializeBoardData,
  serializeTicketForClient,
  type ClientBoardData,
} from "@/lib/serialize/client-props";
import type { ApiResult } from "@/types";
import type { QueueSession } from "@prisma/client";
import type { SerializedTicket } from "@/lib/realtime/types";

export async function fetchQueueBoard(queueId: string): Promise<
  ApiResult<ClientBoardData & { businessId: string }>
> {
  const session = await requireAuth();
  const board = await getQueueBoard(queueId);
  if (!board.success) return board;

  const denied = assertQueueOperator(session, board.data.businessId);
  if (denied && !denied.success) {
    return denied;
  }

  return {
    success: true,
    data: {
      ...serializeBoardData(board.data),
      businessId: board.data.businessId,
    },
  };
}

async function withQueueAccess<T>(
  queueId: string,
  branchId: string | undefined,
  fn: (actorId: string) => Promise<ApiResult<T>>,
) {
  const session = await requireAuth();
  const board = await getQueueBoard(queueId);
  if (!board.success) return board;

  const denied = assertQueueOperator(session, board.data.businessId);
  if (denied) return denied as ApiResult<T>;

  const result = await fn(session.user.id);
  if (result.success) {
    revalidatePath("/dashboard");
    if (branchId) {
      revalidatePath(`/dashboard/branches/${branchId}/queue`);
    }
  }
  return result;
}

export async function callNextInQueue(
  queueId: string,
  branchId?: string,
): Promise<ApiResult<SerializedTicket | null>> {
  const result = await withQueueAccess(queueId, branchId, (actorId) =>
    callNextTicket(queueId, actorId),
  );
  if (!result.success) return result;
  return { success: true, data: result.data ? serializeTicketForClient(result.data) : null };
}

export async function completeQueueTicket(
  ticketId: string,
  queueId: string,
  branchId?: string,
): Promise<ApiResult<SerializedTicket>> {
  const result = await withQueueAccess(queueId, branchId, (actorId) =>
    completeTicket(ticketId, actorId),
  );
  if (!result.success) return result;
  return { success: true, data: serializeTicketForClient(result.data) };
}

export async function cancelQueueTicket(
  ticketId: string,
  queueId: string,
  branchId?: string,
): Promise<ApiResult<SerializedTicket>> {
  const result = await withQueueAccess(queueId, branchId, (actorId) =>
    cancelTicket(ticketId, actorId),
  );
  if (!result.success) return result;
  return { success: true, data: serializeTicketForClient(result.data) };
}

export async function pauseSession(
  sessionId: string,
  queueId: string,
  branchId?: string,
) {
  return withQueueAccess(queueId, branchId, (actorId) => pauseQueueSession(sessionId, actorId));
}

export async function resumeSession(
  sessionId: string,
  queueId: string,
  branchId?: string,
) {
  return withQueueAccess(queueId, branchId, (actorId) => resumeQueueSession(sessionId, actorId));
}

export async function openQueueSessionAction(
  queueId: string,
  branchId: string,
): Promise<ApiResult<QueueSession>> {
  const session = await requireAuth();
  const queue = await prisma.queue.findFirst({
    where: { id: queueId, branchId, ...notDeleted() },
    include: { branch: { select: { businessId: true } } },
  });

  if (!queue) {
    return { success: false, error: "Queue not found", code: "NOT_FOUND" };
  }

  const denied = assertQueueOperator(session, queue.branch.businessId);
  if (denied) return denied as ApiResult<QueueSession>;

  const result = await openQueueSession(queueId, session.user.id);
  if (result.success) {
    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/branches/${branchId}/queue`);
    revalidatePath(`/dashboard/branches/${branchId}/qr`);
  }
  return result;
}

export async function verifyBranchAccess(branchId: string) {
  const session = await requireAuth();
  const businessId = session.user.activeBusinessId;
  if (!businessId) return null;

  const branch = await getBranchById(branchId, businessId);
  if (!branch) return null;

  return { branch, businessId, session };
}
