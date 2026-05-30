import { Suspense } from "react";
import { requireBusinessSession } from "@/lib/auth/session";
import { getAnalyticsReport } from "@/lib/services/analytics-service";
import { AnalyticsDashboard } from "@/features/analytics/components/analytics-dashboard";
import { PageHeader } from "@/features/dashboard/components/page-header";
import { BusinessSwitcher } from "@/features/dashboard/components/business-switcher";
import { AnalyticsChartSkeleton } from "@/features/analytics/components/analytics-states";

type AnalyticsPageProps = {
  searchParams: Promise<{ days?: string }>;
};

export default async function AnalyticsPage({ searchParams }: AnalyticsPageProps) {
  const session = await requireBusinessSession();
  const { days: daysParam } = await searchParams;
  const days = parseDays(daysParam);

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden md:space-y-8">
      <PageHeader
        title="Analytics"
        description="Performance insights based on completed and active queue records."
      >
        <BusinessSwitcher
          memberships={session.user.memberships}
          activeBusinessId={session.user.activeBusinessId}
        />
      </PageHeader>

      <Suspense fallback={<AnalyticsPageSkeleton />}>
        <AnalyticsReportLoader businessId={session.membership.businessId} days={days} />
      </Suspense>
    </div>
  );
}

async function AnalyticsReportLoader({
  businessId,
  days,
}: {
  businessId: string;
  days: number;
}) {
  const report = await getAnalyticsReport(businessId, { days });
  return <AnalyticsDashboard initialReport={report} initialDays={days} />;
}

function AnalyticsPageSkeleton() {
  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden md:space-y-8">
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <AnalyticsChartSkeleton key={i} />
        ))}
      </div>
      <div className="grid min-w-0 gap-4 md:gap-6 lg:grid-cols-2">
        <AnalyticsChartSkeleton />
        <AnalyticsChartSkeleton />
      </div>
    </div>
  );
}

function parseDays(value?: string): number {
  const n = Number.parseInt(value ?? "7", 10);
  if (Number.isNaN(n)) return 7;
  return Math.min(Math.max(n, 1), 90);
}
