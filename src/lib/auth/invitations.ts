import "server-only";

import { randomUUID } from "crypto";
import type { BusinessRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { MANAGEMENT_ROLES } from "@/lib/auth/roles";
import type { ApiResult } from "@/types";

const INVITATION_TTL_DAYS = 7;

export type StaffInvitationRecord = {
  id: string;
  email: string;
  role: BusinessRole;
  businessId: string;
  businessName: string;
  expiresAt: Date;
};

export async function createStaffInvitation(input: {
  businessId: string;
  email: string;
  role: BusinessRole;
  invitedById: string;
}): Promise<ApiResult<{ token: string; expiresAt: Date }>> {
  const email = input.email.toLowerCase().trim();

  const inviterMembership = await prisma.businessMember.findFirst({
    where: {
      businessId: input.businessId,
      userId: input.invitedById,
      role: { in: MANAGEMENT_ROLES },
      ...notDeleted(),
    },
  });

  if (!inviterMembership) {
    return { success: false, error: "Insufficient permissions to invite staff", code: "FORBIDDEN" };
  }

  if (!["MANAGER", "STAFF"].includes(input.role)) {
    return {
      success: false,
      error: "Invitations can only assign MANAGER or STAFF roles",
      code: "INVALID_ROLE",
    };
  }

  const existingMember = await prisma.user.findFirst({
    where: {
      email,
      ...notDeleted(),
      businessMembers: {
        some: { businessId: input.businessId, ...notDeleted() },
      },
    },
  });

  if (existingMember) {
    return { success: false, error: "User is already a member of this business", code: "ALREADY_MEMBER" };
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITATION_TTL_DAYS);

  const invitation = await prisma.staffInvitation.upsert({
    where: {
      businessId_email: { businessId: input.businessId, email },
    },
    create: {
      businessId: input.businessId,
      email,
      role: input.role,
      invitedById: input.invitedById,
      expiresAt,
      token: randomUUID(),
    },
    update: {
      role: input.role,
      invitedById: input.invitedById,
      expiresAt,
      acceptedAt: null,
      revokedAt: null,
      token: randomUUID(),
    },
  });

  return { success: true, data: { token: invitation.token, expiresAt: invitation.expiresAt } };
}

export async function getValidInvitation(
  token: string,
): Promise<StaffInvitationRecord | null> {
  const invitation = await prisma.staffInvitation.findFirst({
    where: {
      token,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { business: { select: { name: true, deletedAt: true } } },
  });

  if (!invitation || invitation.business.deletedAt) return null;

  return {
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    businessId: invitation.businessId,
    businessName: invitation.business.name,
    expiresAt: invitation.expiresAt,
  };
}

export async function acceptStaffInvitation(input: {
  token: string;
  userId: string;
}): Promise<ApiResult<{ businessId: string; role: BusinessRole }>> {
  const invitation = await prisma.staffInvitation.findFirst({
    where: {
      token: input.token,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
  });

  if (!invitation) {
    return { success: false, error: "Invitation is invalid or expired", code: "INVALID_INVITE" };
  }

  const user = await prisma.user.findFirst({
    where: { id: input.userId, ...notDeleted() },
  });

  if (!user) {
    return { success: false, error: "User not found", code: "NOT_FOUND" };
  }

  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    return {
      success: false,
      error: "Invitation email does not match your account",
      code: "EMAIL_MISMATCH",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.businessMember.upsert({
      where: {
        businessId_userId: {
          businessId: invitation.businessId,
          userId: input.userId,
        },
      },
      create: {
        businessId: invitation.businessId,
        userId: input.userId,
        role: invitation.role,
        invitedBy: invitation.invitedById,
      },
      update: {
        role: invitation.role,
        deletedAt: null,
      },
    });

    await tx.staffInvitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });
  });

  return {
    success: true,
    data: { businessId: invitation.businessId, role: invitation.role },
  };
}

export async function revokeStaffInvitation(input: {
  invitationId: string;
  revokedById: string;
}): Promise<ApiResult<void>> {
  const invitation = await prisma.staffInvitation.findUnique({
    where: { id: input.invitationId },
  });

  if (!invitation || invitation.acceptedAt || invitation.revokedAt) {
    return { success: false, error: "Invitation not found", code: "NOT_FOUND" };
  }

  const inviterMembership = await prisma.businessMember.findFirst({
    where: {
      businessId: invitation.businessId,
      userId: input.revokedById,
      role: { in: MANAGEMENT_ROLES },
      ...notDeleted(),
    },
  });

  if (!inviterMembership) {
    return { success: false, error: "Insufficient permissions", code: "FORBIDDEN" };
  }

  await prisma.staffInvitation.update({
    where: { id: invitation.id },
    data: { revokedAt: new Date() },
  });

  return { success: true, data: undefined };
}
