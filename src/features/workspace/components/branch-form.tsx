"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { BranchStatus } from "@prisma/client";
import { toast } from "sonner";
import {
  createBranchAction,
  updateBranchAction,
  archiveBranchAction,
} from "@/features/workspace/actions/workspace-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type BranchFormValues = {
  id?: string;
  name: string;
  city?: string;
  addressLine1?: string;
  phone?: string;
  email?: string;
  latitude?: string;
  longitude?: string;
  status?: BranchStatus;
  requireGeofence?: boolean;
  geofenceRadiusMeters?: number;
};

type BranchFormProps = {
  mode: "create" | "edit";
  initial?: BranchFormValues;
  onCancel?: () => void;
  onSuccess?: () => void;
};

const STATUSES: BranchStatus[] = ["ACTIVE", "INACTIVE", "MAINTENANCE", "CLOSED"];

export function BranchForm({ mode, initial, onCancel, onSuccess }: BranchFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    const payload = {
      name: String(data.get("name") ?? "").trim(),
      city: String(data.get("city") ?? "").trim() || undefined,
      addressLine1: String(data.get("addressLine1") ?? "").trim() || undefined,
      phone: String(data.get("phone") ?? "").trim() || undefined,
      email: String(data.get("email") ?? "").trim() || undefined,
      latitude: parseOptionalNumber(data.get("latitude")),
      longitude: parseOptionalNumber(data.get("longitude")),
      requireGeofence: data.get("requireGeofence") === "on",
      geofenceRadiusMeters: Number(data.get("geofenceRadiusMeters") || 100),
      status: (data.get("status") as BranchStatus) || "ACTIVE",
    };

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createBranchAction(payload)
          : await updateBranchAction({ branchId: initial!.id!, ...payload });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(mode === "create" ? "Branch created" : "Branch updated");
      router.refresh();
      onSuccess?.();
    });
  }

  function handleArchive() {
    if (!initial?.id) return;
    startTransition(async () => {
      const result = await archiveBranchAction(initial.id!);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Branch archived");
      router.refresh();
      onSuccess?.();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {mode === "create" ? "Create branch" : "Edit branch"}
        </CardTitle>
        <CardDescription>
          {mode === "create"
            ? "Add a new location to your workspace."
            : "Update branch details and geofence settings."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="branch-name">Name</Label>
            <Input
              id="branch-name"
              name="name"
              defaultValue={initial?.name}
              required
              minLength={2}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="branch-city">City</Label>
              <Input id="branch-city" name="city" defaultValue={initial?.city ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="branch-phone">Phone</Label>
              <Input id="branch-phone" name="phone" type="tel" defaultValue={initial?.phone ?? ""} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="branch-address">Address</Label>
            <Input
              id="branch-address"
              name="addressLine1"
              defaultValue={initial?.addressLine1 ?? ""}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="branch-email">Email</Label>
            <Input
              id="branch-email"
              name="email"
              type="email"
              defaultValue={initial?.email ?? ""}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="branch-lat">Latitude</Label>
              <Input
                id="branch-lat"
                name="latitude"
                type="number"
                step="any"
                defaultValue={initial?.latitude ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="branch-lng">Longitude</Label>
              <Input
                id="branch-lng"
                name="longitude"
                type="number"
                step="any"
                defaultValue={initial?.longitude ?? ""}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="branch-status">Status</Label>
            <Select id="branch-status" name="status" defaultValue={initial?.status ?? "ACTIVE"}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </div>

          <div className="bg-muted/40 space-y-3 rounded-lg border p-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="requireGeofence"
                defaultChecked={initial?.requireGeofence}
                className="size-4 rounded border"
              />
              Require geofence at join
            </label>
            <div className="space-y-2">
              <Label htmlFor="geofenceRadiusMeters">Geofence radius (meters)</Label>
              <Input
                id="geofenceRadiusMeters"
                name="geofenceRadiusMeters"
                type="number"
                min={50}
                max={5000}
                defaultValue={initial?.geofenceRadiusMeters ?? 100}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : mode === "create" ? "Create branch" : "Save changes"}
            </Button>
            {onCancel ? (
              <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>

        {mode === "edit" && initial?.id ? (
          <div className="border-destructive/30 mt-6 border-t pt-4">
            {!confirmDelete ? (
              <Button
                type="button"
                variant="outline"
                className="text-destructive border-destructive/40"
                onClick={() => setConfirmDelete(true)}
              >
                Archive branch
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="text-destructive text-sm">
                  Archive this branch and its queues? This cannot be undone from the UI.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isPending}
                    onClick={handleArchive}
                  >
                    Confirm archive
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function parseOptionalNumber(value: FormDataEntryValue | null): number | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}
