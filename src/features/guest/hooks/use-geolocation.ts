"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  GEOLOCATION_MAX_AGE_MS,
  GEOLOCATION_TIMEOUT_MS,
} from "@/lib/geofence/constants";
import { GEOFENCE_MESSAGES } from "@/lib/geofence/messages";
import type { Coordinates } from "@/lib/geofence/types";

export type GeolocationStatus =
  | "idle"
  | "requesting"
  | "granted"
  | "denied"
  | "unavailable"
  | "timeout"
  | "unsupported";

export type GeolocationState = {
  status: GeolocationStatus;
  coords: Coordinates | null;
  accuracyMeters: number | null;
  errorMessage: string | null;
};

const INITIAL_STATE: GeolocationState = {
  status: "idle",
  coords: null,
  accuracyMeters: null,
  errorMessage: null,
};

type UseGeolocationOptions = {
  /** When false, no location is requested. Default true. */
  enabled?: boolean;
  /** Re-request on mount when enabled. Default true — one-shot only, no watch. */
  requestOnMount?: boolean;
};

/**
 * One-shot browser geolocation for queue join.
 * Does not use watchPosition — location is checked once when joining.
 */
export function useGeolocation({
  enabled = true,
  requestOnMount = true,
}: UseGeolocationOptions = {}) {
  const [state, setState] = useState<GeolocationState>(INITIAL_STATE);
  const requestedRef = useRef(false);

  const requestLocation = useCallback(() => {
    if (!enabled) return;

    if (typeof window === "undefined" || !navigator.geolocation) {
      setState({
        status: "unsupported",
        coords: null,
        accuracyMeters: null,
        errorMessage: GEOFENCE_MESSAGES.unsupported,
      });
      return;
    }

    setState((prev) => ({
      ...prev,
      status: "requesting",
      errorMessage: null,
    }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({
          status: "granted",
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
          accuracyMeters: position.coords.accuracy,
          errorMessage: null,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setState({
            status: "denied",
            coords: null,
            accuracyMeters: null,
            errorMessage: GEOFENCE_MESSAGES.permissionDenied,
          });
          return;
        }

        if (error.code === error.TIMEOUT) {
          setState({
            status: "timeout",
            coords: null,
            accuracyMeters: null,
            errorMessage: GEOFENCE_MESSAGES.timeout,
          });
          return;
        }

        setState({
          status: "unavailable",
          coords: null,
          accuracyMeters: null,
          errorMessage: GEOFENCE_MESSAGES.unavailable,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: GEOLOCATION_MAX_AGE_MS,
      },
    );
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !requestOnMount || requestedRef.current) return;
    requestedRef.current = true;
    requestLocation();
  }, [enabled, requestOnMount, requestLocation]);

  useEffect(() => {
    if (!enabled) {
      setState(INITIAL_STATE);
      requestedRef.current = false;
    }
  }, [enabled]);

  const isReady = state.status === "granted" && state.coords !== null;
  const isLoading = state.status === "requesting" || state.status === "idle";
  const isBlocked =
    state.status === "denied" ||
    state.status === "unavailable" ||
    state.status === "timeout" ||
    state.status === "unsupported";

  return {
    ...state,
    isReady,
    isLoading,
    isBlocked,
    requestLocation,
  };
}
