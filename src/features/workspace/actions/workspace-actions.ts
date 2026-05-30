"use server";

import { revalidatePath } from "next/cache";
import type { BranchStatus, QueueStatus } from "@prisma/client";
import { requireAuth, requireBusinessSession } from "@/lib/auth/session";
import { assertCanManage, assertCanOperate, AuthError } from "@/lib/auth/guards";
import {
  archiveBranch,
  archiveQueue,
  closeQueueSessionById,
  completeOnboarding,
  createBranch,
  createQueue,
  listBranchQueues,
  updateBranch,
  updateBusinessProfile,
  updateQueue,
  userHasBusiness,
} from "@/lib/services/workspace-service";
import { openQueueSession } from "@/lib/services/queue-service";
import type { ApiResult } from "@/types";

function forbidden<T>(): ApiResult<T> {
  return { success: false, error: "Management access required", code: "FORBIDDEN" };
}

function operatorForbidden<T>(): ApiResult<T> {
  return { success: false, error: "Operator access required", code: "FORBIDDEN" };
}

function ensureManage(session: Awaited<ReturnType<typeof requireBusinessSession>>): ApiResult<void> | null {
  try {
    assertCanManage(session, session.membership.businessId);
    return null;
  } catch (error) {
    if (error instanceof AuthError) return forbidden();
    throw error;
  }
}

function ensureOperate(session: Awaited<ReturnType<typeof requireBusinessSession>>): ApiResult<void> | null {
  try {
    assertCanOperate(session, session.membership.businessId);
    return null;
  } catch (error) {
    if (error instanceof AuthError) return operatorForbidden();
    throw error;
  }
}

export async function checkNeedsOnboarding(): Promise<boolean> {
  const session = await requireAuth();
  return !(await userHasBusiness(session.user.id));
}

export async function submitOnboardingAction(input: {
  businessName: string;
  industry?: string;
  branchName: string;
  city?: string;
  addressLine1?: string;
  phone?: string;
  email?: string;
  queueName: string;
}): Promise<ApiResult<{ businessId: string }>> {
  const session = await requireAuth();
  const result = await completeOnboarding({
    userId: session.user.id,
    ...input,
  });

  if (result.success) {
    revalidatePath("/dashboard");
    revalidatePath("/onboarding");
  }

  return result.success
    ? { success: true, data: { businessId: result.data.businessId } }
    : result;
}

export async function createBranchAction(input: {
  name: string;
  city?: string;
  addressLine1?: string;
  phone?: string;
  email?: string;
  latitude?: number;
  longitude?: number;
  requireGeofence?: boolean;
  geofenceRadiusMeters?: number;
  status?: BranchStatus;
}) {
  const session = await requireBusinessSession();
  const denied = ensureManage(session);
  if (denied) return denied;

  const result = await createBranch({
    businessId: session.membership.businessId,
    ...input,
  });

  if (result.success) {
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/branches");
  }

  return result;
}

export async function updateBranchAction(input: {
  branchId: string;
  name?: string;
  city?: string;
  addressLine1?: string;
  phone?: string;
  email?: string;
  latitude?: number | null;
  longitude?: number | null;
  requireGeofence?: boolean;
  geofenceRadiusMeters?: number;
  status?: BranchStatus;
}) {
  const session = await requireBusinessSession();
  const denied = ensureManage(session);
  if (denied) return denied;

  const result = await updateBranch({
    businessId: session.membership.businessId,
    ...input,
  });

  if (result.success) {
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/branches");
    revalidatePath(`/dashboard/branches/${input.branchId}/queue`);
  }

  return result;
}

export async function archiveBranchAction(branchId: string) {
  const session = await requireBusinessSession();
  const denied = ensureManage(session);
  if (denied) return denied;

  const result = await archiveBranch(branchId, session.membership.businessId);

  if (result.success) {
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/branches");
  }

  return result;
}

export async function createQueueAction(input: {
  branchId: string;
  name: string;
  description?: string;
  avgServiceMinutes?: number;
  maxCapacity?: number | null;
  status?: QueueStatus;
  allowQrJoin?: boolean;
}) {
  const session = await requireBusinessSession();
  const denied = ensureManage(session);
  if (denied) return denied;

  const result = await createQueue({
    businessId: session.membership.businessId,
    ...input,
  });

  if (result.success) {
    revalidatePath(`/dashboard/branches/${input.branchId}/queue`);
    revalidatePath("/dashboard/branches");
  }

  return result;
}

export async function updateQueueAction(input: {
  queueId: string;
  branchId: string;
  name?: string;
  description?: string | null;
  avgServiceMinutes?: number;
  maxCapacity?: number | null;
  status?: QueueStatus;
  allowQrJoin?: boolean;
}) {
  const session = await requireBusinessSession();
  const denied = ensureManage(session);
  if (denied) return denied;

  const result = await updateQueue({
    businessId: session.membership.businessId,
    ...input,
  });

  if (result.success) {
    revalidatePath(`/dashboard/branches/${input.branchId}/queue`);
  }

  return result;
}

export async function archiveQueueAction(queueId: string, branchId: string) {
  const session = await requireBusinessSession();
  const denied = ensureManage(session);
  if (denied) return denied;

  const result = await archiveQueue(queueId, branchId, session.membership.businessId);

  if (result.success) {
    revalidatePath(`/dashboard/branches/${branchId}/queue`);
  }

  return result;
}

export async function openQueueSessionForQueueAction(queueId: string, branchId: string) {
  const session = await requireBusinessSession();
  const denied = ensureOperate(session);
  if (denied) return denied;

  const result = await openQueueSession(queueId, session.user.id);

  if (result.success) {
    revalidatePath(`/dashboard/branches/${branchId}/queue`);
    revalidatePath(`/dashboard/branches/${branchId}/qr`);
  }

  return result;
}

export async function closeQueueSessionAction(sessionId: string, branchId: string) {
  const session = await requireBusinessSession();
  const denied = ensureOperate(session);
  if (denied) return denied;

  const result = await closeQueueSessionById(sessionId, session.user.id);

  if (result.success) {
    revalidatePath(`/dashboard/branches/${branchId}/queue`);
  }

  return result;
}

export async function updateBusinessProfileAction(input: {
  name?: string;
  industry?: string | null;
  primaryColor?: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
}) {
  const session = await requireBusinessSession();
  const denied = ensureManage(session);
  if (denied) return denied;

  const result = await updateBusinessProfile({
    businessId: session.membership.businessId,
    ...input,
  });

  if (result.success) {
    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard");
  }

  return result;
}

export async function fetchBranchQueuesList(branchId: string) {
  const session = await requireBusinessSession();
  return listBranchQueues(branchId, session.membership.businessId);
}
