import type {
  Business,
  BusinessMember,
  Branch,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import type { ApiResult } from "@/types";

export type BusinessContext = {
  business: Business;
  role: BusinessMember["role"];
};

export type SessionContext = {
  userId: string;
  email: string;
  name: string | null;
  memberships: BusinessContext[];
  activeBusinessId: string | null;
};

export async function getSessionContext(userId: string): Promise<ApiResult<SessionContext>> {
  const user = await prisma.user.findFirst({
    where: { id: userId, ...notDeleted() },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    return { success: false, error: "User not found", code: "NOT_FOUND" };
  }

  const memberships = await prisma.businessMember.findMany({
    where: { userId, ...notDeleted() },
    include: { business: true },
    orderBy: { joinedAt: "asc" },
  });

  return {
    success: true,
    data: {
      userId: user.id,
      email: user.email,
      name: user.name,
      memberships: memberships.map((m) => ({
        business: m.business,
        role: m.role,
      })),
      activeBusinessId: memberships[0]?.businessId ?? null,
    },
  };
}

export async function getBusinessBySlug(slug: string): Promise<Business | null> {
  return prisma.business.findFirst({
    where: { slug, ...notDeleted() },
  });
}

export async function getBranchesByBusiness(
  businessId: string,
): Promise<Branch[]> {
  return prisma.branch.findMany({
    where: { businessId, ...notDeleted() },
    orderBy: { name: "asc" },
  });
}

export async function getMemberRole(
  businessId: string,
  userId: string,
): Promise<BusinessMember["role"] | null> {
  const member = await prisma.businessMember.findFirst({
    where: { businessId, userId, ...notDeleted() },
    select: { role: true },
  });
  return member?.role ?? null;
}

export type BusinessWithBranches = Prisma.BusinessGetPayload<{
  include: { branches: true };
}>;

export async function getBusinessWithBranches(
  businessId: string,
): Promise<BusinessWithBranches | null> {
  return prisma.business.findFirst({
    where: { id: businessId, ...notDeleted() },
    include: {
      branches: {
        where: notDeleted(),
        orderBy: { name: "asc" },
      },
    },
  });
}
