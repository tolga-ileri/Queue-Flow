import type { BusinessRole } from "@prisma/client";
import type { Session } from "next-auth";
import { redirect } from "next/navigation";
import {
  hasMinimumRole,
  isManagementRole,
  isOperatorRole,
  type ExtendedRole,
} from "@/lib/auth/roles";
import {
  getActiveMembership,
  getMembershipForBusiness,
  type MembershipClaim,
} from "@/lib/auth/memberships";

export class AuthError extends Error {
  constructor(
    message: string,
    public code: string = "UNAUTHORIZED",
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export function getSessionMembership(
  session: Session,
  businessId?: string,
): MembershipClaim | undefined {
  const targetBusinessId = businessId ?? session.user.activeBusinessId ?? undefined;
  if (!targetBusinessId) {
    return getActiveMembership(session.user.memberships, session.user.activeBusinessId);
  }
  return getMembershipForBusiness(session.user.memberships, targetBusinessId);
}

export function assertAuthenticated(session: Session | null): asserts session is Session {
  if (!session?.user?.id) {
    throw new AuthError("Authentication required", "UNAUTHENTICATED");
  }
}

export function assertBusinessAccess(
  session: Session,
  businessId: string,
): MembershipClaim {
  const membership = getMembershipForBusiness(session.user.memberships, businessId);
  if (!membership) {
    throw new AuthError("You do not have access to this business", "FORBIDDEN");
  }
  return membership;
}

export function assertRole(
  session: Session,
  businessId: string,
  allowedRoles: BusinessRole[],
): MembershipClaim {
  const membership = assertBusinessAccess(session, businessId);
  if (!allowedRoles.includes(membership.role)) {
    throw new AuthError("Insufficient permissions", "FORBIDDEN");
  }
  return membership;
}

export function assertMinimumRole(
  session: Session,
  businessId: string,
  minimumRole: ExtendedRole,
): MembershipClaim {
  const membership = assertBusinessAccess(session, businessId);
  if (!hasMinimumRole(membership.role, minimumRole)) {
    throw new AuthError("Insufficient permissions", "FORBIDDEN");
  }
  return membership;
}

export function assertCanManage(session: Session, businessId: string): MembershipClaim {
  const membership = assertBusinessAccess(session, businessId);
  if (!isManagementRole(membership.role)) {
    throw new AuthError("Management access required", "FORBIDDEN");
  }
  return membership;
}

export function assertCanOperate(session: Session, businessId: string): MembershipClaim {
  const membership = assertBusinessAccess(session, businessId);
  if (!isOperatorRole(membership.role)) {
    throw new AuthError("Operator access required", "FORBIDDEN");
  }
  return membership;
}

export function redirectIfUnauthorized(error: unknown): never {
  if (error instanceof AuthError) {
    if (error.code === "UNAUTHENTICATED") {
      redirect("/login");
    }
    redirect("/dashboard?error=forbidden");
  }
  throw error;
}
