"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { BusinessRole } from "@prisma/client";
import { inviteStaffAction } from "@/features/auth/actions/invite-action";
import { revokeStaffInvitationAction } from "@/features/auth/actions/revoke-invite-action";
import { formatRole } from "@/lib/auth/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

type TeamMember = {
  id: string;
  role: BusinessRole;
  user: { name: string | null; email: string };
};

type PendingInvitation = {
  id: string;
  email: string;
  role: BusinessRole;
};

type TeamSettingsPanelProps = {
  businessId: string;
  members: TeamMember[];
  invitations: PendingInvitation[];
};

export function TeamSettingsPanel({ businessId, members, invitations }: TeamSettingsPanelProps) {
  const router = useRouter();
  const [isInviting, startInvite] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);

  function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const role = data.get("role") as Extract<BusinessRole, "MANAGER" | "STAFF">;

    startInvite(async () => {
      const result = await inviteStaffAction({ businessId, email, role });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`Invitation sent to ${email}`);
      form.reset();
      router.refresh();
    });
  }

  function handleRevoke(invitationId: string) {
    setRevokingId(invitationId);
    void (async () => {
      const result = await revokeStaffInvitationAction(invitationId);
      setRevokingId(null);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Invitation cancelled");
      router.refresh();
    })();
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2 text-sm font-medium">Members</h3>
        <ul className="space-y-2">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
            >
              <div>
                <p className="font-medium">{member.user.name ?? member.user.email}</p>
                <p className="text-muted-foreground text-xs">{member.user.email}</p>
              </div>
              <Badge variant="outline">{formatRole(member.role)}</Badge>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-2 text-xs">
          Member removal is not available in this release — contact an owner to change roles.
        </p>
      </div>

      <Separator />

      <div>
        <h3 className="mb-3 text-sm font-medium">Invite staff</h3>
        <form onSubmit={handleInvite} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                name="email"
                type="email"
                placeholder="colleague@example.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-role">Role</Label>
              <Select id="invite-role" name="role" defaultValue="STAFF" required>
                <option value="STAFF">Staff</option>
                <option value="MANAGER">Manager</option>
              </Select>
            </div>
            <Button type="submit" disabled={isInviting}>
              {isInviting ? "Sending…" : "Send invite"}
            </Button>
          </div>
        </form>
      </div>

      {invitations.length > 0 ? (
        <>
          <Separator />
          <div>
            <h3 className="mb-2 text-sm font-medium">Pending invitations</h3>
            <ul className="space-y-2">
              {invitations.map((inv) => (
                <li
                  key={inv.id}
                  className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{inv.email}</p>
                    <Badge variant="secondary" className="mt-1">
                      {formatRole(inv.role)}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={revokingId === inv.id}
                    onClick={() => handleRevoke(inv.id)}
                  >
                    Cancel
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}
