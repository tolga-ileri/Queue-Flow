import type { Branch } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import {
  MAX_GEOFENCE_RADIUS_METERS,
  MIN_GEOFENCE_RADIUS_METERS,
  DEFAULT_ALLOW_MANUAL_FALLBACK,
} from "@/lib/geofence/constants";
import { resolveGeofenceConfig, parseBranchGeofenceSettings } from "@/lib/geofence/config";
import { validateJoinLocation } from "@/lib/geofence/validate";
import type { BranchGeofenceSettings, GeofenceValidationResult } from "@/lib/geofence/types";
import type { ApiResult } from "@/types";

export { resolveGeofenceConfig, isGeofenceRequired } from "@/lib/geofence/config";
export { validateJoinLocation } from "@/lib/geofence/validate";

function decimalToNumber(value: Branch["latitude"]): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export async function validateQueueJoinGeofence(input: {
  queueId: string;
  joinLatitude?: number;
  joinLongitude?: number;
}): Promise<GeofenceValidationResult & { config: ReturnType<typeof resolveGeofenceConfig> | null }> {
  const queue = await prisma.queue.findFirst({
    where: { id: input.queueId, ...notDeleted() },
    include: { branch: true },
  });

  if (!queue) {
    return {
      allowed: false,
      code: "BRANCH_LOCATION_UNAVAILABLE",
      message: "Queue not found",
      distanceMeters: null,
      withinGeofence: null,
      config: null,
    };
  }

  const config = resolveGeofenceConfig(queue.branch, queue);
  const joinLocation =
    input.joinLatitude !== undefined && input.joinLongitude !== undefined
      ? { latitude: input.joinLatitude, longitude: input.joinLongitude }
      : null;

  return { ...validateJoinLocation(config, joinLocation), config };
}

export async function getBranchGeofenceSettings(
  businessId: string,
): Promise<BranchGeofenceSettings[]> {
  const branches = await prisma.branch.findMany({
    where: { businessId, ...notDeleted() },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      requireGeofence: true,
      geofenceRadiusMeters: true,
      latitude: true,
      longitude: true,
      settings: true,
    },
  });

  return branches.map((branch) => {
    const { allowManualFallback } = parseBranchGeofenceSettings(branch.settings);
    return {
      branchId: branch.id,
      branchName: branch.name,
      requireGeofence: branch.requireGeofence,
      geofenceRadiusMeters: branch.geofenceRadiusMeters,
      latitude: decimalToNumber(branch.latitude),
      longitude: decimalToNumber(branch.longitude),
      allowManualFallback,
    };
  });
}

export type UpdateBranchGeofenceInput = {
  branchId: string;
  businessId: string;
  requireGeofence: boolean;
  geofenceRadiusMeters: number;
  allowManualFallback?: boolean;
};

export async function updateBranchGeofenceSettings(
  input: UpdateBranchGeofenceInput,
): Promise<ApiResult<BranchGeofenceSettings>> {
  const branch = await prisma.branch.findFirst({
    where: { id: input.branchId, businessId: input.businessId, ...notDeleted() },
  });

  if (!branch) {
    return { success: false, error: "Branch not found", code: "NOT_FOUND" };
  }

  const radius = Math.min(
    MAX_GEOFENCE_RADIUS_METERS,
    Math.max(MIN_GEOFENCE_RADIUS_METERS, input.geofenceRadiusMeters),
  );

  const existingSettings =
    branch.settings && typeof branch.settings === "object"
      ? (branch.settings as Record<string, unknown>)
      : {};

  const updated = await prisma.branch.update({
    where: { id: input.branchId },
    data: {
      requireGeofence: input.requireGeofence,
      geofenceRadiusMeters: radius,
      settings: {
        ...existingSettings,
        geofence: {
          ...(typeof existingSettings.geofence === "object"
            ? (existingSettings.geofence as Record<string, unknown>)
            : {}),
          allowManualFallback: input.allowManualFallback ?? DEFAULT_ALLOW_MANUAL_FALLBACK,
        },
      },
    },
    select: {
      id: true,
      name: true,
      requireGeofence: true,
      geofenceRadiusMeters: true,
      latitude: true,
      longitude: true,
      settings: true,
    },
  });

  const { allowManualFallback } = parseBranchGeofenceSettings(updated.settings);

  return {
    success: true,
    data: {
      branchId: updated.id,
      branchName: updated.name,
      requireGeofence: updated.requireGeofence,
      geofenceRadiusMeters: updated.geofenceRadiusMeters,
      latitude: decimalToNumber(updated.latitude),
      longitude: decimalToNumber(updated.longitude),
      allowManualFallback,
    },
  };
}
