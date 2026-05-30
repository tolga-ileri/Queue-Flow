"use server";

import { revalidatePath } from "next/cache";
import { revokeStaffInvitation } from "@/lib/auth/invitations";
import { requireAuth } from "@/lib/auth/session";
import type { ApiResult } from "@/types";

export async function revokeStaffInvitationAction(
  invitationId: string,
): Promise<ApiResult<void>> {
  const session = await requireAuth();
  const result = await revokeStaffInvitation({
    invitationId,
    revokedById: session.user.id,
  });

  if (result.success) {
    revalidatePath("/dashboard/settings");
  }

  return result;
}
