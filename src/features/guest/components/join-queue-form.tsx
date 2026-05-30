"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, MapPin, Users } from "lucide-react";
import { joinQueueAsGuest, type JoinActionState } from "@/features/guest/actions/guest-actions";
import type { JoinContext } from "@/lib/services/join-service";
import {
  getDeviceSessionId,
  saveGuestTicket,
  stashPendingGuestToken,
  getGuestTicket,
} from "@/features/guest/lib/persistence";
import { QueueClosedState, GuestErrorState } from "@/features/guest/components/guest-states";
import { GeolocationStatusBanner } from "@/features/guest/components/geolocation-status";
import { useGeolocation } from "@/features/guest/hooks/use-geolocation";
import { validateJoinLocation } from "@/lib/geofence/validate";
import { mapServerGeofenceError } from "@/lib/geofence/messages";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatWaitTime } from "@/lib/utils";

const initialState: JoinActionState = {};

function SubmitButton({ disabled }: { disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" size="lg" disabled={pending || disabled}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          Joining…
        </>
      ) : (
        "Join queue"
      )}
    </Button>
  );
}

type JoinQueueFormProps = {
  context: JoinContext;
  branchSlug: string;
};

export function JoinQueueForm({ context, branchSlug }: JoinQueueFormProps) {
  const router = useRouter();
  const [state, formAction] = useActionState(joinQueueAsGuest, initialState);
  const [deviceSessionId, setDeviceSessionId] = useState("");
  const geofence = context.geofence;

  const geo = useGeolocation({ enabled: geofence.required });

  useEffect(() => {
    setDeviceSessionId(getDeviceSessionId());

    const existing = getGuestTicket(context.branch.id);
    if (existing) {
      router.replace(`/ticket/${existing.ticketId}`);
    }
  }, [context.branch.id, router]);

  useEffect(() => {
    if (state.ticketId && state.guestToken) {
      saveGuestTicket({
        ticketId: state.ticketId,
        guestToken: state.guestToken,
        sessionId: context.session!.id,
        queueId: context.queue.id,
        branchId: context.branch.id,
        branchSlug: context.branch.slug,
        businessSlug: context.business.slug,
        queueSlug: context.queue.slug,
        savedAt: new Date().toISOString(),
      });
      stashPendingGuestToken(state.ticketId, state.guestToken);
      router.push(`/ticket/${state.ticketId}`);
    }
  }, [state, context, router]);

  const clientGeofenceCheck = useMemo(() => {
    if (!geofence.required || !geo.coords) return null;
    return validateJoinLocation(geofence, geo.coords);
  }, [geofence, geo.coords]);

  if (!context.isJoinable) {
    return (
      <QueueClosedState
        branchName={context.branch.name}
        joinHref={`/join/${branchSlug}${context.business.slug ? `?b=${context.business.slug}&queue=${context.queue.slug}` : ""}`}
        message={context.closedReason ?? undefined}
      />
    );
  }

  const withinRange = clientGeofenceCheck?.withinGeofence ?? null;
  const canJoin =
    Boolean(deviceSessionId) &&
    (!geofence.required || (geo.isReady && clientGeofenceCheck?.allowed === true));

  const serverError = state.error
    ? mapServerGeofenceError(state.errorCode ?? "", state.error)
    : null;

  return (
    <Card className="mx-auto w-full max-w-md border-0 shadow-lg sm:border sm:shadow-sm">
      <CardHeader className="text-center">
        <p className="text-muted-foreground text-sm">{context.business.name}</p>
        <CardTitle className="text-2xl">{context.queue.name}</CardTitle>
        <CardDescription className="flex items-center justify-center gap-1">
          <MapPin className="size-3.5" />
          {context.branch.name}
          {context.branch.city ? ` · ${context.branch.city}` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-muted/50 flex items-center gap-3 rounded-lg p-3 text-sm">
          <Users className="text-muted-foreground size-5 shrink-0" />
          <div>
            <p className="font-medium">Walk-in queue</p>
            <p className="text-muted-foreground">
              Avg. wait ~{formatWaitTime(context.queue.avgServiceMinutes)} per person
            </p>
          </div>
        </div>

        <GeolocationStatusBanner
          required={geofence.required}
          status={geo.status}
          errorMessage={geo.errorMessage}
          distanceMeters={clientGeofenceCheck?.distanceMeters ?? null}
          radiusMeters={geofence.required ? geofence.radiusMeters : null}
          withinRange={withinRange}
          onRetry={geo.requestLocation}
        />

        {serverError ? (
          <Alert variant="destructive">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        ) : null}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="queueId" value={context.queue.id} />
          <input type="hidden" name="deviceSessionId" value={deviceSessionId} />
          {context.qrCode ? <input type="hidden" name="qrCode" value={context.qrCode} /> : null}
          {geo.coords ? (
            <>
              <input type="hidden" name="latitude" value={geo.coords.latitude} />
              <input type="hidden" name="longitude" value={geo.coords.longitude} />
            </>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="customerName">Your name</Label>
            <Input
              id="customerName"
              name="customerName"
              placeholder="How should we call you?"
              autoComplete="name"
              required
              autoFocus={!geofence.required}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone (optional)</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder="For status updates"
              autoComplete="tel"
            />
          </div>

          <SubmitButton disabled={!canJoin} />
        </form>

        <p className="text-muted-foreground text-center text-xs">
          {geofence.required
            ? "Location is checked once when you join — we never track you continuously."
            : "No app download required. Keep this page open for live updates."}
        </p>
      </CardContent>
    </Card>
  );
}

export function JoinPageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="text-muted-foreground size-8 animate-spin" />
    </div>
  );
}

export function JoinPageNotFound() {
  return (
    <GuestErrorState
      title="Location not found"
      message="This QR code or link may be outdated. Please ask staff for assistance."
      actionHref="/"
      actionLabel="Home"
    />
  );
}
