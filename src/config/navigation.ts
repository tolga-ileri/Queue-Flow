import type { LucideIcon } from "lucide-react";
import { BarChart3, Building2, LayoutDashboard, Settings } from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
};

export const dashboardNav: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Branches", href: "/dashboard/branches", icon: Building2 },
  { title: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { title: "Settings", href: "/dashboard/settings", icon: Settings },
];

/** Normalize trailing slash for consistent route matching. */
export function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/**
 * Dashboard sidebar active state.
 * Dashboard is exact-match only; other items match their segment and nested routes.
 */
export function isDashboardNavActive(pathname: string, href: string): boolean {
  const path = normalizePathname(pathname);

  if (href === "/dashboard") {
    return path === "/dashboard";
  }

  return path === href || path.startsWith(`${href}/`);
}

export const settingsNav: NavItem[] = [
  { title: "General", href: "/dashboard/settings" },
  { title: "Team", href: "/dashboard/settings/team" },
  { title: "Billing", href: "/dashboard/settings/billing" },
] as NavItem[];
