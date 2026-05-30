import type { Coordinates } from "@/lib/geofence/types";

const EARTH_RADIUS_METERS = 6371e3;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Haversine distance between two WGS-84 coordinates in meters.
 */
export function haversineDistanceMeters(from: Coordinates, to: Coordinates): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLng = toRadians(to.longitude - from.longitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLng / 2) ** 2;

  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** True when `point` is within `radiusMeters` of `center`. */
export function isWithinRadius(
  center: Coordinates,
  point: Coordinates,
  radiusMeters: number,
): boolean {
  return haversineDistanceMeters(center, point) <= radiusMeters;
}

/** @deprecated Use isWithinRadius — kept for existing call sites. */
export function isWithinGeofence(params: {
  branchLat: number;
  branchLng: number;
  radiusMeters: number;
  joinLat: number;
  joinLng: number;
}): boolean {
  return isWithinRadius(
    { latitude: params.branchLat, longitude: params.branchLng },
    { latitude: params.joinLat, longitude: params.joinLng },
    params.radiusMeters,
  );
}

export function formatDistanceMeters(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
