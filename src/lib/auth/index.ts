import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { authConfig } from "@/lib/auth/auth.config";
import { verifyPassword } from "@/lib/auth/password";
import {
  getActiveMembership,
  loadUserMemberships,
  resolveActiveBusinessId,
  type MembershipClaim,
} from "@/lib/auth/memberships";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: process.env.AUTH_SECRET,
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase().trim();

        const user = await prisma.user.findFirst({
          where: { email, ...notDeleted() },
        });

        if (!user?.passwordHash) return null;

        const valid = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        const memberships = await loadUserMemberships(user.id);
        const activeBusinessId = await resolveActiveBusinessId(user.id);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          memberships,
          activeBusinessId,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger, session }) {
      try {
        if (user?.id) {
          token.sub = user.id;
          token.email = user.email;
          token.name = user.name;
          token.picture = user.image;
          token.memberships =
            "memberships" in user && Array.isArray(user.memberships)
              ? user.memberships
              : await loadUserMemberships(user.id);
          token.activeBusinessId =
            "activeBusinessId" in user && typeof user.activeBusinessId === "string"
              ? user.activeBusinessId
              : await resolveActiveBusinessId(user.id);
        }

        if (trigger === "update" && token.sub) {
          const update = session as { activeBusinessId?: string } | undefined;
          if (update?.activeBusinessId) {
            token.activeBusinessId = await resolveActiveBusinessId(
              token.sub,
              update.activeBusinessId,
            );
          } else {
            token.memberships = await loadUserMemberships(token.sub);
            token.activeBusinessId = await resolveActiveBusinessId(
              token.sub,
              token.activeBusinessId as string | undefined,
            );
          }
        }
      } catch (error) {
        console.error("[auth] JWT callback failed:", error);
        token.memberships = token.memberships ?? [];
        token.activeBusinessId = token.activeBusinessId ?? null;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        const memberships = (token.memberships ?? []) as MembershipClaim[];
        session.user.memberships = memberships;
        session.user.activeBusinessId = (token.activeBusinessId as string | null) ?? null;
        session.user.activeMembership = getActiveMembership(
          memberships,
          session.user.activeBusinessId,
        );
      }
      return session;
    },
  },
});
