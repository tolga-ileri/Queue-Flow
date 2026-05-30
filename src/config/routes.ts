export const siteConfig = {
  name: "QueueFlow",
  description: "Enterprise queue management for teams and service businesses.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
} as const;

export const authRoutes = {
  login: "/login",
  signup: "/signup",
  callback: "/auth/callback",
  onboarding: "/onboarding",
} as const;

export const protectedRoutes = {
  dashboard: "/dashboard",
  branches: "/dashboard/branches",
  analytics: "/dashboard/analytics",
  settings: "/dashboard/settings",
} as const;

export const publicRoutes = ["/", "/join", "/ticket", "/pricing"] as const;

export function isProtectedPath(pathname: string): boolean {
  return pathname.startsWith("/dashboard") || pathname.startsWith("/onboarding");
}

export function isAuthPath(pathname: string): boolean {
  return pathname.startsWith("/login") || pathname.startsWith("/signup");
}

export function isOnboardingPath(pathname: string): boolean {
  return pathname.startsWith("/onboarding");
}
