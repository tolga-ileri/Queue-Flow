import Link from "next/link";
import { BarChart3, Building2, Plus, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type DashboardQuickActionsProps = {
  firstBranchId?: string;
  canManage: boolean;
};

export function DashboardQuickActions({ firstBranchId, canManage }: DashboardQuickActionsProps) {
  return (
    <Card className="bg-gradient-to-br from-primary/5 via-background to-background border-primary/10">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Quick actions</CardTitle>
        <CardDescription>Common tasks for your workspace</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {canManage ? (
          <Button asChild size="sm" variant="default">
            <Link href="/dashboard/branches">
              <Plus className="size-4" />
              Create branch
            </Link>
          </Button>
        ) : null}
        {firstBranchId ? (
          <>
            <Button asChild size="sm" variant="outline">
              <Link href={`/dashboard/branches/${firstBranchId}/queue`}>
                <Building2 className="size-4" />
                Open queue board
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/dashboard/branches/${firstBranchId}/qr`}>
                <QrCode className="size-4" />
                QR poster
              </Link>
            </Button>
          </>
        ) : null}
        <Button asChild size="sm" variant="secondary">
          <Link href="/dashboard/analytics">
            <BarChart3 className="size-4" />
            Analytics
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
