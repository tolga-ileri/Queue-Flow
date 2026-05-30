"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { ClientBranchOverview } from "@/lib/serialize/client-props";
import { BranchCard } from "@/features/dashboard/components/branch-card";
import { BranchForm } from "@/features/workspace/components/branch-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type BranchesManagementProps = {
  branches: ClientBranchOverview[];
  canManage: boolean;
};

export function BranchesManagement({ branches, canManage }: BranchesManagementProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!canManage) {
    if (branches.length === 0) {
      return (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-muted-foreground text-sm">No branches in this workspace yet.</p>
          </CardContent>
        </Card>
      );
    }
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {branches.map((branch) => (
          <BranchCard key={branch.id} branch={branch} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {branches.length} location{branches.length === 1 ? "" : "s"}
        </p>
        {!showCreate && !editingId ? (
          <Button type="button" onClick={() => setShowCreate(true)}>
            <Plus className="size-4" />
            Create branch
          </Button>
        ) : null}
      </div>

      {showCreate ? (
        <BranchForm mode="create" onCancel={() => setShowCreate(false)} onSuccess={() => setShowCreate(false)} />
      ) : null}

      {branches.length === 0 && !showCreate ? (
        <Card className="border-dashed">
          <CardHeader className="text-center">
            <CardTitle className="text-lg">Create your first branch</CardTitle>
            <CardDescription>
              Branches represent physical locations where customers join your queues.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pb-8">
            <Button type="button" onClick={() => setShowCreate(true)}>
              <Plus className="size-4" />
              Create branch
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {branches.map((branch) =>
            editingId === branch.id ? (
              <BranchForm
                key={branch.id}
                mode="edit"
                initial={{
                  id: branch.id,
                  name: branch.name,
                  city: branch.city ?? undefined,
                  addressLine1: branch.addressLine1 ?? undefined,
                  phone: branch.phone ?? undefined,
                  email: branch.email ?? undefined,
                  latitude: branch.latitude != null ? String(Number(branch.latitude)) : undefined,
                  longitude: branch.longitude != null ? String(Number(branch.longitude)) : undefined,
                  status: branch.status,
                  requireGeofence: branch.requireGeofence,
                  geofenceRadiusMeters: branch.geofenceRadiusMeters ?? undefined,
                }}
                onCancel={() => setEditingId(null)}
                onSuccess={() => setEditingId(null)}
              />
            ) : (
              <div key={branch.id} className="space-y-2">
                <BranchCard branch={branch} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setShowCreate(false);
                    setEditingId(branch.id);
                  }}
                >
                  Edit branch
                </Button>
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
