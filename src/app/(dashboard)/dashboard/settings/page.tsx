import { requireBusinessSession } from "@/lib/auth/session";
import { isManagementRole, formatRole } from "@/lib/auth/roles";
import { formatBrandingDisplay } from "@/lib/branding/format";
import {
  fetchBusinessSettings,
  fetchTeamData,
  fetchBranchGeofenceSettings,
} from "@/features/dashboard/actions/dashboard-actions";
import { BranchGeofenceSettingsList } from "@/features/dashboard/components/branch-geofence-settings";
import { BusinessGeneralSettings } from "@/features/dashboard/components/business-general-settings";
import { TeamSettingsPanel } from "@/features/dashboard/components/team-settings-panel";
import { PageHeader } from "@/features/dashboard/components/page-header";
import { BusinessSwitcher } from "@/features/dashboard/components/business-switcher";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function readSettingsContact(settings: unknown) {
  if (!settings || typeof settings !== "object") {
    return { phone: null as string | null, email: null as string | null, primaryColor: undefined as string | undefined };
  }
  const record = settings as Record<string, unknown>;
  const branding =
    record.branding && typeof record.branding === "object"
      ? (record.branding as Record<string, unknown>)
      : {};
  const contact =
    record.contact && typeof record.contact === "object"
      ? (record.contact as Record<string, unknown>)
      : {};

  return {
    phone: typeof contact.phone === "string" ? contact.phone : null,
    email: typeof contact.email === "string" ? contact.email : null,
    primaryColor: typeof branding.primaryColor === "string" ? branding.primaryColor : undefined,
  };
}

export default async function SettingsPage() {
  const session = await requireBusinessSession();
  const canManage = isManagementRole(session.membership.role);

  const [settings, team, geofenceBranches] = await Promise.all([
    fetchBusinessSettings(),
    canManage ? fetchTeamData() : null,
    canManage ? fetchBranchGeofenceSettings() : null,
  ]);

  const brandingLabel = formatBrandingDisplay(settings?.settings);
  const contact = readSettingsContact(settings?.settings);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Workspace configuration and team management."
      >
        <BusinessSwitcher
          memberships={session.user.memberships}
          activeBusinessId={session.user.activeBusinessId}
        />
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">General</CardTitle>
            <CardDescription>Business profile and workspace details</CardDescription>
          </CardHeader>
          <CardContent>
            <BusinessGeneralSettings
              name={settings?.name ?? "—"}
              slug={settings?.slug ?? "—"}
              industry={settings?.industry}
              subscriptionTier={settings?.subscriptionTier ?? "FREE"}
              brandingLabel={brandingLabel}
              primaryColor={contact.primaryColor}
              contactPhone={contact.phone}
              contactEmail={contact.email}
              roleLabel={formatRole(session.membership.role)}
              canEdit={canManage}
            />
          </CardContent>
        </Card>

        <Card className="opacity-80">
          <CardHeader>
            <CardTitle className="text-base">Billing</CardTitle>
            <CardDescription>Not included in graduation MVP</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-muted-foreground space-y-2 text-sm">
              <p>Subscription billing and payment methods are not enabled in this release.</p>
              <div className="flex items-center gap-2">
                <span>Current tier:</span>
                <span className="bg-secondary inline-flex rounded-md px-2 py-0.5 text-xs font-semibold">
                  {settings?.subscriptionTier ?? "FREE"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {canManage && geofenceBranches ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Location &amp; geofence</CardTitle>
            <CardDescription>
              Control whether customers must be on-site to join. Location is checked once at join
              time only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BranchGeofenceSettingsList branches={geofenceBranches} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team</CardTitle>
          <CardDescription>
            {canManage
              ? "Members and pending invitations"
              : "Staff management — contact a manager for changes"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {canManage && team ? (
            <TeamSettingsPanel
              businessId={session.membership.businessId}
              members={team.members}
              invitations={team.invitations}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              Team management is available to owners, admins, and managers.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
