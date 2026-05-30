import { formatDistanceMeters } from "@/lib/geofence/distance";

export const GEOFENCE_MESSAGES = {
  permissionDenied:
    "Location permission was denied. Enable location access in your browser settings to join this queue.",
  unavailable:
    "We couldn't determine your location. Please try again or move closer to the branch.",
  timeout: "Location request timed out. Please try again.",
  unsupported: "Your browser doesn't support location services.",
  tooFar: (distanceMeters: number, radiusMeters: number) =>
    `You are too far away (${formatDistanceMeters(distanceMeters)} away, must be within ${formatDistanceMeters(radiusMeters)}). Please move closer to join.`,
  locationRequired:
    "Your location is required to join this queue. We only check once when you join — we don't track you afterward.",
  withinRange: "You're within range — you can join the queue.",
  verifying: "Checking your location…",
  branchUnavailable:
    "This branch hasn't configured its location yet. Please ask staff for assistance.",
} as const;

export function mapServerGeofenceError(code: string, fallback: string): string {
  switch (code) {
    case "OUTSIDE_GEOFENCE":
      return "You are too far away from this location to join the queue.";
    case "GEOFENCE_REQUIRED":
    case "LOCATION_REQUIRED":
      return GEOFENCE_MESSAGES.locationRequired;
    case "BRANCH_LOCATION_UNAVAILABLE":
      return GEOFENCE_MESSAGES.branchUnavailable;
    default:
      return fallback;
  }
}
