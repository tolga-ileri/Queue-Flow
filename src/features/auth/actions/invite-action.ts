"use server";

import type { BusinessRole } from "@prisma/client";
import { createStaffInvitation } from "@/lib/auth/invitations";
import { requireAuth } from "@/lib/auth/session";
import { assertCanManage } from "@/lib/auth/guards";
import type { ApiResult } from "@/types";

export async function inviteStaffAction(input: {
  businessId: string;
  email: string;
  role: Extract<BusinessRole, "MANAGER" | "STAFF">;
}): Promise<ApiResult<{ inviteUrl: string; expiresAt: Date }>> {
  const session = await requireAuth();
  assertCanManage(session, input.businessId);

  const result = await createStaffInvitation({
    businessId: input.businessId,
    email: input.email,
    role: input.role,
    invitedById: session.user.id,
  });

  if (!result.success) {
    return result;
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const inviteUrl = `${baseUrl}/signup?invite=${result.data.token}`;

  return {
    success: true,
    data: { inviteUrl, expiresAt: result.data.expiresAt },
  };
}
