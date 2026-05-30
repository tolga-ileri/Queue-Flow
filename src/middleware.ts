import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|api/auth|api/push|icons|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
