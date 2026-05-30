"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { QueueStatus } from "@prisma/client";
import { toast } from "sonner";
import {
  createQueueAction,
  updateQueueAction,
  archiveQueueAction,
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

export type QueueFormValues = {
  id?: string;
  name: string;
  description?: string;
  avgServiceMinutes?: number;
  maxCapacity?: number | null;
  status?: QueueStatus;
  allowQrJoin?: boolean;
};

type QueueFormProps = {
  branchId: string;
  mode: "create" | "edit";
  initial?: QueueFormValues;
  onCancel?: () => void;
  onSuccess?: () => void;
};

const STATUSES: QueueStatus[] = ["OPEN", "PAUSED", "CLOSED"];

export function QueueForm({ branchId, mode, initial, onCancel, onSuccess }: QueueFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    const payload = {
      name: String(data.get("name") ?? "").trim(),
      description: String(data.get("description") ?? "").trim() || undefined,
      avgServiceMinutes: Number(data.get("avgServiceMinutes") || 10),
      maxCapacity: parseOptionalInt(data.get("maxCapacity")),
      status: (data.get("status") as QueueStatus) || "OPEN",
      allowQrJoin: data.get("allowQrJoin") !== "off",
    };

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createQueueAction({ branchId, ...payload })
          : await updateQueueAction({ branchId, queueId: initial!.id!, ...payload });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(mode === "create" ? "Queue created" : "Queue updated");
      router.refresh();
      onSuccess?.();
    });
  }

  function handleArchive() {
    if (!initial?.id) return;
    startTransition(async () => {
      const result = await archiveQueueAction(initial.id!, branchId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Queue archived");
      router.refresh();
      onSuccess?.();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {mode === "create" ? "Create queue" : "Edit queue"}
        </CardTitle>
        <CardDescription>
          Queues define how customers join and wait at this branch.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="queue-name">Queue name</Label>
            <Input
              id="queue-name"
              name="name"
              defaultValue={initial?.name}
              required
              minLength={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="queue-description">Description</Label>
            <Input
              id="queue-description"
              name="description"
              defaultValue={initial?.description ?? ""}
              placeholder="Optional customer-facing description"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="avgServiceMinutes">Est. service (minutes)</Label>
              <Input
                id="avgServiceMinutes"
                name="avgServiceMinutes"
                type="number"
                min={1}
                max={240}
                defaultValue={initial?.avgServiceMinutes ?? 10}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxCapacity">Daily capacity</Label>
              <Input
                id="maxCapacity"
                name="maxCapacity"
                type="number"
                min={1}
                placeholder="Unlimited"
                defaultValue={initial?.maxCapacity ?? ""}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="queue-status">Status</Label>
            <Select id="queue-status" name="status" defaultValue={initial?.status ?? "OPEN"}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="allowQrJoin"
              defaultChecked={initial?.allowQrJoin ?? true}
              className="size-4 rounded border"
            />
            Allow QR join
          </label>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : mode === "create" ? "Create queue" : "Save changes"}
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
                Archive queue
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="text-destructive text-sm">Archive this queue permanently?</p>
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

function parseOptionalInt(value: FormDataEntryValue | null): number | null | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
