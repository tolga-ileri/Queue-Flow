import type { BusinessRole } from "@prisma/client";

/** Primary operational roles for QueueFlow RBAC. */
export const APP_ROLES = ["OWNER", "MANAGER", "STAFF"] as const;

export type AppRole = (typeof APP_ROLES)[number];

/** Extended roles stored in the database (includes ADMIN, VIEWER for enterprise). */
export type ExtendedRole = BusinessRole;

const ROLE_RANK: Record<BusinessRole, number> = {
  OWNER: 100,
  ADMIN: 90,
  MANAGER: 70,
  STAFF: 50,
  VIEWER: 10,
};

export function roleRank(role: BusinessRole): number {
  return ROLE_RANK[role];
}

export function hasMinimumRole(userRole: BusinessRole, minimum: BusinessRole): boolean {
  return roleRank(userRole) >= roleRank(minimum);
}

/** Roles that can manage staff and business settings. */
export const MANAGEMENT_ROLES: BusinessRole[] = ["OWNER", "ADMIN", "MANAGER"];

/** Roles that can operate queues (call tickets, manage sessions). */
export const OPERATOR_ROLES: BusinessRole[] = ["OWNER", "ADMIN", "MANAGER", "STAFF"];

/** Roles with full business ownership privileges. */
export const OWNER_ROLES: BusinessRole[] = ["OWNER"];

export function isManagementRole(role: BusinessRole): boolean {
  return MANAGEMENT_ROLES.includes(role);
}

export function isOperatorRole(role: BusinessRole): boolean {
  return OPERATOR_ROLES.includes(role);
}

export function formatRole(role: BusinessRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}
