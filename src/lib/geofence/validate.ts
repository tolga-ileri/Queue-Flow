import { haversineDistanceMeters, isWithinRadius } from "@/lib/geofence/distance";
import { GEOFENCE_MESSAGES } from "@/lib/geofence/messages";
import type { Coordinates, GeofenceConfig, GeofenceValidationResult } from "@/lib/geofence/types";

export function validateJoinLocation(
  config: GeofenceConfig,
  joinLocation?: Coordinates | null,
): GeofenceValidationResult {
  if (!config.required) {
    return {
      allowed: true,
      code: "GEOFENCE_NOT_REQUIRED",
      message: "",
      distanceMeters: null,
      withinGeofence: null,
    };
  }

  if (config.branchLatitude === null || config.branchLongitude === null) {
    return {
      allowed: false,
      code: "BRANCH_LOCATION_UNAVAILABLE",
      message: GEOFENCE_MESSAGES.branchUnavailable,
      distanceMeters: null,
      withinGeofence: null,
    };
  }

  if (!joinLocation) {
    return {
      allowed: false,
      code: "LOCATION_REQUIRED",
      message: GEOFENCE_MESSAGES.locationRequired,
      distanceMeters: null,
      withinGeofence: null,
    };
  }

  const branchCenter: Coordinates = {
    latitude: config.branchLatitude,
    longitude: config.branchLongitude,
  };

  const distanceMeters = haversineDistanceMeters(branchCenter, joinLocation);
  const within = isWithinRadius(branchCenter, joinLocation, config.radiusMeters);

  if (!within) {
    return {
      allowed: false,
      code: "OUTSIDE_GEOFENCE",
      message: GEOFENCE_MESSAGES.tooFar(distanceMeters, config.radiusMeters),
      distanceMeters,
      withinGeofence: false,
    };
  }

  return {
    allowed: true,
    code: "WITHIN_GEOFENCE",
    message: GEOFENCE_MESSAGES.withinRange,
    distanceMeters,
    withinGeofence: true,
  };
}
