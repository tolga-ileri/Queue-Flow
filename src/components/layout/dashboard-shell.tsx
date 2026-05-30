"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { dashboardNav, isDashboardNavActive } from "@/config/navigation";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { formatRole } from "@/lib/auth/roles";
import type { AuthSession } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";

export const SIDEBAR_STORAGE_KEY = "qf-sidebar-collapsed";

type DashboardShellProps = {
  children: React.ReactNode;
  session: AuthSession;
};

export function DashboardShell({ children, session }: DashboardShellProps) {
  const pathname = usePathname();
  const membership = session.user.activeMembership;
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === "true") setCollapsed(true);
    setHydrated(true);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  }

  const sidebarWidth = collapsed ? "md:w-16" : "md:w-64";

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "border-border bg-card fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r transition-transform duration-200 ease-out md:relative md:translate-x-0 md:transition-[width]",
          sidebarWidth,
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
          !hydrated && "md:w-64",
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b px-3">
          {!collapsed ? (
            <span className="truncate text-lg font-semibold tracking-tight">QueueFlow</span>
          ) : (
            <span className="mx-auto text-sm font-bold">QF</span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden size-8 shrink-0 md:inline-flex"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </Button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
          {dashboardNav.map((item) => {
            const isActive = isDashboardNavActive(pathname, item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                title={collapsed ? item.title : undefined}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  collapsed && "justify-center px-2",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {!collapsed ? <span>{item.title}</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-border space-y-3 border-t p-3">
          {!collapsed ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {session.user.name ?? session.user.email}
              </p>
              {membership ? (
                <>
                  <p className="text-muted-foreground truncate text-xs">
                    {membership.businessName}
                  </p>
                  <p className="text-muted-foreground text-xs">{formatRole(membership.role)}</p>
                </>
              ) : null}
            </div>
          ) : null}
          <LogoutButton showLabel={!collapsed} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-border bg-background/95 sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-4 backdrop-blur md:hidden">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </Button>
          <span className="flex-1 truncate font-semibold">QueueFlow</span>
          <ThemeToggle />
        </header>

        <div className="hidden items-center justify-end gap-2 px-4 pt-4 md:flex md:px-6">
          <ThemeToggle />
        </div>

        <main key={pathname} className="flex-1 overflow-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
