import type { DefaultSession } from "next-auth";
import type { MembershipClaim } from "@/lib/auth/memberships";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      memberships: MembershipClaim[];
      activeBusinessId: string | null;
      activeMembership?: MembershipClaim;
    };
  }

  interface User {
    memberships?: MembershipClaim[];
    activeBusinessId?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    memberships?: MembershipClaim[];
    activeBusinessId?: string | null;
  }
}

export {};
