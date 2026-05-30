"use server";

import { revalidatePath } from "next/cache";
import type { BranchStatus } from "@prisma/client";
import { requireBusinessSession } from "@/lib/auth/session";
import { assertCanManage, assertCanOperate } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import {
  getDashboardOverview,
  getBranchById,
  updateBranchStatus,
  type DashboardOverview,
} from "@/lib/services/dashboard-service";
import {
  getAnalyticsReport,
  getBusinessSettings,
  getBusinessMembers,
  getPendingInvitations,
} from "@/lib/services/analytics-service";
import { getQueuesWithLiveCounts } from "@/lib/services/queue-service";
import {
  getBranchGeofenceSettings,
  updateBranchGeofenceSettings,
} from "@/lib/services/geofence-service";
import type { BranchGeofenceSettings } from "@/lib/geofence/types";
import type { ApiResult } from "@/types";

async function withBusinessAccess<T>(
  fn: (businessId: string) => Promise<T>,
): Promise<T | null> {
  const session = await requireBusinessSession();
  return fn(session.membership.businessId);
}

export async function fetchDashboardOverview(): Promise<DashboardOverview | null> {
  return withBusinessAccess((businessId) => getDashboardOverview(businessId));
}

export async function fetchBranchQueues(branchId: string) {
  const session = await requireBusinessSession();
  const branch = await getBranchById(branchId, session.membership.businessId);
  if (!branch) return null;

  try {
    assertCanOperate(session, session.membership.businessId);
  } catch {
    return null;
  }

  return getQueuesWithLiveCounts(branchId);
}

export async function fetchBranch(branchId: string) {
  const session = await requireBusinessSession();
  return getBranchById(branchId, session.membership.businessId);
}

export async function fetchAnalyticsReport(days = 7) {
  return withBusinessAccess((businessId) => getAnalyticsReport(businessId, { days }));
}

export async function fetchBusinessSettings() {
  return withBusinessAccess((businessId) => getBusinessSettings(businessId));
}

export async function fetchTeamData() {
  return withBusinessAccess(async (businessId) => {
    const [members, invitations] = await Promise.all([
      getBusinessMembers(businessId),
      getPendingInvitations(businessId),
    ]);
    return { members, invitations };
  });
}

export async function updateBranchStatusAction(
  branchId: string,
  status: BranchStatus,
): Promise<ApiResult<void>> {
  const session = await requireBusinessSession();

  try {
    assertCanManage(session, session.membership.businessId);
  } catch {
    return { success: false, error: "Management access required", code: "FORBIDDEN" };
  }

  const updated = await updateBranchStatus(branchId, session.membership.businessId, status);
  if (!updated) {
    return { success: false, error: "Branch not found", code: "NOT_FOUND" };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/branches");
  revalidatePath(`/dashboard/branches/${branchId}/queue`);

  return { success: true, data: undefined };
}

export async function fetchBranchGeofenceSettings(): Promise<BranchGeofenceSettings[] | null> {
  return withBusinessAccess((businessId) => getBranchGeofenceSettings(businessId));
}

export async function updateBranchGeofenceAction(input: {
  branchId: string;
  requireGeofence: boolean;
  geofenceRadiusMeters: number;
}): Promise<ApiResult<void>> {
  const session = await requireBusinessSession();

  try {
    assertCanManage(session, session.membership.businessId);
  } catch {
    return { success: false, error: "Management access required", code: "FORBIDDEN" };
  }

  const result = await updateBranchGeofenceSettings({
    branchId: input.branchId,
    businessId: session.membership.businessId,
    requireGeofence: input.requireGeofence,
    geofenceRadiusMeters: input.geofenceRadiusMeters,
  });

  if (!result.success) return result;

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/branches");
  revalidatePath("/join", "layout");

  return { success: true, data: undefined };
}

export async function updateBusinessNameAction(name: string): Promise<ApiResult<void>> {
  const session = await requireBusinessSession();

  try {
    assertCanManage(session, session.membership.businessId);
  } catch {
    return { success: false, error: "Management access required", code: "FORBIDDEN" };
  }

  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    return {
      success: false,
      error: "Business name must be between 2 and 100 characters",
      code: "VALIDATION",
    };
  }

  const business = await prisma.business.findFirst({
    where: { id: session.membership.businessId, ...notDeleted() },
  });

  if (!business) {
    return { success: false, error: "Business not found", code: "NOT_FOUND" };
  }

  await prisma.business.update({
    where: { id: business.id },
    data: { name: trimmed },
  });

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");

  return { success: true, data: undefined };
}

export type { DashboardOverview, BranchGeofenceSettings };
