import { AlertCircle } from "lucide-react";
import { requireBusinessSession } from "@/lib/auth/session";
import { isManagementRole } from "@/lib/auth/roles";
import { fetchDashboardOverview } from "@/features/dashboard/actions/dashboard-actions";
import { DashboardKpis } from "@/features/dashboard/components/dashboard-kpis";
import { ActivityFeed } from "@/features/dashboard/components/activity-feed";
import { BranchCard } from "@/features/dashboard/components/branch-card";
import { PageHeader } from "@/features/dashboard/components/page-header";
import { BusinessSwitcher } from "@/features/dashboard/components/business-switcher";
import { DashboardQuickActions } from "@/features/dashboard/components/dashboard-quick-actions";
import { serializeBranchOverview } from "@/lib/serialize/client-props";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type DashboardPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const session = await requireBusinessSession();
  const { error } = await searchParams;
  const overview = await fetchDashboardOverview();
  const canManage = isManagementRole(session.membership.role);

  return (
    <div className="space-y-8">
      <PageHeader
        title={overview?.business.name ?? "Dashboard"}
        description={`Welcome back${session.user.name ? `, ${session.user.name}` : ""}. Here's what's happening across your workspace.`}
      >
        <BusinessSwitcher
          memberships={session.user.memberships}
          activeBusinessId={session.user.activeBusinessId}
        />
      </PageHeader>

      {error === "forbidden" ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>You don&apos;t have permission to access that resource.</AlertDescription>
        </Alert>
      ) : null}

      {overview ? (
        <>
          <DashboardKpis {...overview.kpis} />

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              <section>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">Branches</h2>
                </div>
                {overview.branches.length > 0 ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {overview.branches.map((branch) => (
                      <BranchCard key={branch.id} branch={serializeBranchOverview(branch)} />
                    ))}
                  </div>
                ) : (
                  <Card className="border-dashed">
                    <CardHeader>
                      <CardTitle className="text-base">No branches yet</CardTitle>
                      <CardDescription>
                        Create a branch to start accepting customers in line.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-muted-foreground text-sm">
                        Go to Branches to add your first location.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </section>

              <ActivityFeed items={overview.recentActivity} />
            </div>

            <div className="space-y-6">
              <DashboardQuickActions
                firstBranchId={overview.branches[0]?.id}
                canManage={canManage}
              />

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Active queues</CardTitle>
                  <CardDescription>Live sessions across branches</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {overview.kpis.activeSessions > 0 ? (
                    overview.branches
                      .filter((b) => b.waitingCount > 0 || b.servingCount > 0)
                      .slice(0, 5)
                      .map((branch) => (
                        <div
                          key={branch.id}
                          className="bg-muted/50 flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm"
                        >
                          <span className="truncate font-medium">{branch.name}</span>
                          <span className="text-muted-foreground shrink-0 tabular-nums">
                            {branch.waitingCount} waiting · {branch.servingCount} serving
                          </span>
                        </div>
                      ))
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      No active queue sessions. Open a session from a branch queue board.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      ) : (
        <Alert>
          <AlertDescription>Unable to load dashboard data.</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
