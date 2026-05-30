import type { Branch, Queue } from "@prisma/client";
import {
  DEFAULT_ALLOW_MANUAL_FALLBACK,
  DEFAULT_GEOFENCE_RADIUS_METERS,
} from "@/lib/geofence/constants";
import type { GeofenceConfig } from "@/lib/geofence/types";

type BranchGeofenceSource = Pick<
  Branch,
  | "requireGeofence"
  | "latitude"
  | "longitude"
  | "geofenceRadiusMeters"
  | "settings"
>;

type QueueGeofenceSource = Pick<Queue, "requireGeofence">;

export function parseBranchGeofenceSettings(settings: unknown): {
  allowManualFallback: boolean;
} {
  if (!settings || typeof settings !== "object") {
    return { allowManualFallback: DEFAULT_ALLOW_MANUAL_FALLBACK };
  }

  const geofence = (settings as Record<string, unknown>).geofence;
  if (!geofence || typeof geofence !== "object") {
    return { allowManualFallback: DEFAULT_ALLOW_MANUAL_FALLBACK };
  }

  return {
    allowManualFallback:
      (geofence as Record<string, unknown>).allowManualFallback === true,
  };
}

function decimalToNumber(value: Branch["latitude"]): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function isGeofenceRequired(
  branch: Pick<Branch, "requireGeofence">,
  queue: QueueGeofenceSource,
): boolean {
  return Boolean(branch.requireGeofence || queue.requireGeofence);
}

export function resolveGeofenceConfig(
  branch: BranchGeofenceSource,
  queue: QueueGeofenceSource,
): GeofenceConfig {
  const { allowManualFallback } = parseBranchGeofenceSettings(branch.settings);

  return {
    required: isGeofenceRequired(branch, queue),
    branchLatitude: decimalToNumber(branch.latitude),
    branchLongitude: decimalToNumber(branch.longitude),
    radiusMeters: branch.geofenceRadiusMeters ?? DEFAULT_GEOFENCE_RADIUS_METERS,
    allowManualFallback,
  };
}
