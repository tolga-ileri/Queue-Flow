import { AlertCircle, CheckCircle2, Loader2, MapPin, RefreshCw } from "lucide-react";
import { GEOFENCE_MESSAGES } from "@/lib/geofence/messages";
import { formatDistanceMeters } from "@/lib/geofence/distance";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { GeolocationStatus } from "@/features/guest/hooks/use-geolocation";

type GeolocationStatusBannerProps = {
  required: boolean;
  status: GeolocationStatus;
  errorMessage: string | null;
  distanceMeters: number | null;
  radiusMeters: number | null;
  withinRange: boolean | null;
  onRetry?: () => void;
};

export function GeolocationStatusBanner({
  required,
  status,
  errorMessage,
  distanceMeters,
  radiusMeters,
  withinRange,
  onRetry,
}: GeolocationStatusBannerProps) {
  if (!required) return null;

  if (status === "requesting" || status === "idle") {
    return (
      <Alert>
        <Loader2 className="size-4 animate-spin" />
        <AlertDescription>{GEOFENCE_MESSAGES.verifying}</AlertDescription>
      </Alert>
    );
  }

  if (status === "denied") {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" />
        <AlertDescription className="space-y-2">
          <p>{errorMessage ?? GEOFENCE_MESSAGES.permissionDenied}</p>
          {onRetry ? (
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="size-3.5" />
              Try again
            </Button>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  }

  if (status === "timeout" || status === "unavailable" || status === "unsupported") {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" />
        <AlertDescription className="space-y-2">
          <p>{errorMessage ?? GEOFENCE_MESSAGES.unavailable}</p>
          {onRetry ? (
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="size-3.5" />
              Retry location
            </Button>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  }

  if (withinRange === false) {
    return (
      <Alert variant="destructive">
        <MapPin className="size-4" />
        <AlertDescription>
          {distanceMeters != null && radiusMeters != null
            ? GEOFENCE_MESSAGES.tooFar(distanceMeters, radiusMeters)
            : "You are too far away from this location to join the queue."}
        </AlertDescription>
      </Alert>
    );
  }

  if (withinRange === true) {
    return (
      <Alert className="border-emerald-500/40 bg-emerald-500/10">
        <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
        <AlertDescription className="text-emerald-800 dark:text-emerald-300">
          {GEOFENCE_MESSAGES.withinRange}
          {distanceMeters != null ? (
            <span className="text-muted-foreground block text-xs">
              ~{formatDistanceMeters(distanceMeters)} from branch
            </span>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}
