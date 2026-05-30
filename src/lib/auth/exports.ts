export { authConfig } from "@/lib/auth/auth.config";
export { hashPassword, verifyPassword, validatePasswordStrength } from "@/lib/auth/password";
export {
  loadUserMemberships,
  resolveActiveBusinessId,
  getMembershipForBusiness,
  getActiveMembership,
  type MembershipClaim,
} from "@/lib/auth/memberships";
export {
  hasMinimumRole,
  isManagementRole,
  isOperatorRole,
  formatRole,
  MANAGEMENT_ROLES,
  OPERATOR_ROLES,
  OWNER_ROLES,
} from "@/lib/auth/roles";
export {
  assertAuthenticated,
  assertBusinessAccess,
  assertRole,
  assertMinimumRole,
  assertCanManage,
  assertCanOperate,
  getSessionMembership,
  AuthError,
} from "@/lib/auth/guards";
export { getSession, requireAuth, requireBusinessSession, type AuthSession } from "@/lib/auth/session";
export {
  createStaffInvitation,
  getValidInvitation,
  acceptStaffInvitation,
  revokeStaffInvitation,
} from "@/lib/auth/invitations";
