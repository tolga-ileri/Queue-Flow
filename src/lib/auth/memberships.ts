import type { BusinessRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";

export type MembershipClaim = {
  businessId: string;
  businessName: string;
  businessSlug: string;
  role: BusinessRole;
};

export async function loadUserMemberships(userId: string): Promise<MembershipClaim[]> {
  const memberships = await prisma.businessMember.findMany({
    where: { userId, ...notDeleted() },
    include: {
      business: {
        select: { id: true, name: true, slug: true, deletedAt: true },
      },
    },
    orderBy: { joinedAt: "asc" },
  });

  return memberships
    .filter((m) => m.business.deletedAt === null)
    .map((m) => ({
      businessId: m.business.id,
      businessName: m.business.name,
      businessSlug: m.business.slug,
      role: m.role,
    }));
}

export async function resolveActiveBusinessId(
  userId: string,
  preferredBusinessId?: string | null,
): Promise<string | null> {
  const memberships = await loadUserMemberships(userId);
  if (memberships.length === 0) return null;

  if (
    preferredBusinessId &&
    memberships.some((m) => m.businessId === preferredBusinessId)
  ) {
    return preferredBusinessId;
  }

  return memberships[0]?.businessId ?? null;
}

export function getMembershipForBusiness(
  memberships: MembershipClaim[],
  businessId: string,
): MembershipClaim | undefined {
  return memberships.find((m) => m.businessId === businessId);
}

export function getActiveMembership(
  memberships: MembershipClaim[],
  activeBusinessId: string | null,
): MembershipClaim | undefined {
  if (!activeBusinessId) return memberships[0];
  return getMembershipForBusiness(memberships, activeBusinessId) ?? memberships[0];
}
