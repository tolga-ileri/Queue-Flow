"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { BranchStatus } from "@prisma/client";
import { updateBranchStatusAction } from "@/features/dashboard/actions/dashboard-actions";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

const STATUSES: BranchStatus[] = ["ACTIVE", "INACTIVE", "MAINTENANCE", "CLOSED"];

type BranchStatusSelectProps = {
  branchId: string;
  status: BranchStatus;
};

export function BranchStatusSelect({ branchId, status }: BranchStatusSelectProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="branch-status" className="text-xs">
        Branch status
      </Label>
      <Select
        id="branch-status"
        value={status}
        disabled={isPending}
        onChange={(e) => {
          const next = e.target.value as BranchStatus;
          startTransition(async () => {
            await updateBranchStatusAction(branchId, next);
            router.refresh();
          });
        }}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s.charAt(0) + s.slice(1).toLowerCase()}
          </option>
        ))}
      </Select>
    </div>
  );
}
