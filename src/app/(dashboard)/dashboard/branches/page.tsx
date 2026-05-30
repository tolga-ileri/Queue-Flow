import { requireBusinessSession } from "@/lib/auth/session";
import { isManagementRole } from "@/lib/auth/roles";
import { fetchDashboardOverview } from "@/features/dashboard/actions/dashboard-actions";
import { PageHeader } from "@/features/dashboard/components/page-header";
import { BusinessSwitcher } from "@/features/dashboard/components/business-switcher";
import { BranchesManagement } from "@/features/workspace/components/branches-management";
import { serializeBranchOverview } from "@/lib/serialize/client-props";

export default async function BranchesPage() {
  const session = await requireBusinessSession();
  const overview = await fetchDashboardOverview();
  const canManage = isManagementRole(session.membership.role);
  const branches = (overview?.branches ?? []).map(serializeBranchOverview);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Branches"
        description="Manage locations, geofence settings, and queue boards."
      >
        <BusinessSwitcher
          memberships={session.user.memberships}
          activeBusinessId={session.user.activeBusinessId}
        />
      </PageHeader>

      <BranchesManagement branches={branches} canManage={canManage} />
    </div>
  );
}
