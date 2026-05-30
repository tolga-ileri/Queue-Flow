import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { auth } from "@/lib/auth";
import type { MembershipClaim } from "@/lib/auth/memberships";
import { AuthError, assertAuthenticated } from "@/lib/auth/guards";

export type AuthSession = Session & {
  user: Session["user"] & {
    id: string;
    memberships: MembershipClaim[];
    activeBusinessId: string | null;
    activeMembership?: MembershipClaim;
  };
};

export async function getSession(): Promise<AuthSession | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session as AuthSession;
}

export async function requireAuth(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAuthResult(): Promise<AuthSession> {
  const session = await getSession();
  assertAuthenticated(session);
  return session;
}

export async function requireBusinessSession(
  businessId?: string,
): Promise<AuthSession & { membership: MembershipClaim }> {
  const session = await requireAuth();
  const targetId = businessId ?? session.user.activeBusinessId;

  if (!targetId || session.user.memberships.length === 0) {
    redirect("/onboarding");
  }

  const membership = session.user.memberships.find((m) => m.businessId === targetId);
  if (!membership) {
    redirect("/dashboard?error=forbidden");
  }

  return { ...session, membership };
}

export function isAuthSession(session: Session | null): session is AuthSession {
  return Boolean(session?.user?.id);
}

export { AuthError };
