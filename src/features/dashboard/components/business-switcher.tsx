"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import type { MembershipClaim } from "@/lib/auth/memberships";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type BusinessSwitcherProps = {
  memberships: MembershipClaim[];
  activeBusinessId: string | null;
};

export function BusinessSwitcher({ memberships, activeBusinessId }: BusinessSwitcherProps) {
  const router = useRouter();
  const { update } = useSession();
  const [isPending, startTransition] = useTransition();

  if (memberships.length <= 1) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="business-switcher" className="text-xs">
        Workspace
      </Label>
      <Select
        id="business-switcher"
        value={activeBusinessId ?? ""}
        disabled={isPending}
        onChange={(e) => {
          const businessId = e.target.value;
          startTransition(async () => {
            try {
              await update({ activeBusinessId: businessId });
              router.refresh();
            } catch {
              // Session refresh failed — server-rendered page still has correct data.
            }
          });
        }}
      >
        {memberships.map((m) => (
          <option key={m.businessId} value={m.businessId}>
            {m.businessName}
          </option>
        ))}
      </Select>
    </div>
  );
}
