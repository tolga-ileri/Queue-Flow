"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import type { BranchGeofenceSettings } from "@/lib/geofence/types";
import {
  MIN_GEOFENCE_RADIUS_METERS,
  MAX_GEOFENCE_RADIUS_METERS,
} from "@/lib/geofence/constants";
import { updateBranchGeofenceAction } from "@/features/dashboard/actions/dashboard-actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type BranchGeofenceSettingsListProps = {
  branches: BranchGeofenceSettings[];
};

export function BranchGeofenceSettingsList({ branches }: BranchGeofenceSettingsListProps) {
  if (branches.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">No branches configured for this workspace.</p>
    );
  }

  return (
    <div className="space-y-4">
      {branches.map((branch) => (
        <BranchGeofenceCard key={branch.branchId} branch={branch} />
      ))}
    </div>
  );
}

function BranchGeofenceCard({ branch }: { branch: BranchGeofenceSettings }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);

    startTransition(async () => {
      const result = await updateBranchGeofenceAction({
        branchId: branch.branchId,
        requireGeofence: data.get("requireGeofence") === "on",
        geofenceRadiusMeters: Number(data.get("radius")),
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`Geofence settings saved for ${branch.branchName}`);
      router.refresh();
    });
  }

  const hasCoordinates = branch.latitude !== null && branch.longitude !== null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{branch.branchName}</CardTitle>
            <CardDescription className="mt-1 flex items-center gap-1">
              <MapPin className="size-3.5" />
              {hasCoordinates
                ? `${branch.latitude!.toFixed(4)}, ${branch.longitude!.toFixed(4)}`
                : "Coordinates not set"}
            </CardDescription>
          </div>
          <Badge variant={branch.requireGeofence ? "success" : "secondary"}>
            {branch.requireGeofence ? "Geofence on" : "Geofence off"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="requireGeofence"
              defaultChecked={branch.requireGeofence}
              className="size-4 rounded border"
            />
            <span>
              Require location to join queue
              <span className="text-muted-foreground block text-xs">
                Customers must be within the geofence radius
              </span>
            </span>
          </label>

          <div className="space-y-2">
            <Label htmlFor={`radius-${branch.branchId}`}>Geofence radius (meters)</Label>
            <Input
              id={`radius-${branch.branchId}`}
              name="radius"
              type="number"
              min={MIN_GEOFENCE_RADIUS_METERS}
              max={MAX_GEOFENCE_RADIUS_METERS}
              step={5}
              defaultValue={branch.geofenceRadiusMeters ?? 100}
              required
            />
            <p className="text-muted-foreground text-xs">
              Allowed range: {MIN_GEOFENCE_RADIUS_METERS}–{MAX_GEOFENCE_RADIUS_METERS} m
            </p>
          </div>

          {!hasCoordinates && branch.requireGeofence ? (
            <p className="text-destructive text-xs">
              This branch has geofence enabled but no coordinates — set latitude/longitude in the
              database or contact support.
            </p>
          ) : null}

          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "Saving…" : "Save geofence settings"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
