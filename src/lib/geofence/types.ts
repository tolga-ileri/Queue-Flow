export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type GeofenceConfig = {
  required: boolean;
  branchLatitude: number | null;
  branchLongitude: number | null;
  radiusMeters: number;
  allowManualFallback: boolean;
};

export type GeofenceValidationCode =
  | "GEOFENCE_NOT_REQUIRED"
  | "WITHIN_GEOFENCE"
  | "OUTSIDE_GEOFENCE"
  | "LOCATION_REQUIRED"
  | "BRANCH_LOCATION_UNAVAILABLE"
  | "PERMISSION_DENIED";

export type GeofenceValidationResult = {
  allowed: boolean;
  code: GeofenceValidationCode;
  message: string;
  distanceMeters: number | null;
  withinGeofence: boolean | null;
};

export type BranchGeofenceSettings = {
  branchId: string;
  branchName: string;
  requireGeofence: boolean;
  geofenceRadiusMeters: number | null;
  latitude: number | null;
  longitude: number | null;
  allowManualFallback: boolean;
};
