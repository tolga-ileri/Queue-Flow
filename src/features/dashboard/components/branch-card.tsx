import Link from "next/link";
import { ArrowRight, MapPin, QrCode } from "lucide-react";
import type { ClientBranchOverview } from "@/lib/serialize/client-props";
import { BranchStatusBadge } from "@/features/dashboard/components/status-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type BranchCardProps = {
  branch: ClientBranchOverview;
};

export function BranchCard({ branch }: BranchCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-lg">{branch.name}</CardTitle>
            <CardDescription className="mt-1 flex items-center gap-1">
              <MapPin className="size-3.5 shrink-0" />
              {branch.city ?? branch.slug}
            </CardDescription>
          </div>
          <BranchStatusBadge status={branch.status} />
        </div>
      </CardHeader>
      <CardContent className="mt-auto space-y-4">
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Queues" value={branch.queueCount} />
          <Stat label="Waiting" value={branch.waitingCount} />
          <Stat label="Serving" value={branch.servingCount} />
        </dl>
        <div className="flex flex-col gap-2">
          <Button asChild className="w-full" variant="outline">
            <Link href={`/dashboard/branches/${branch.id}/queue`}>
              Open queue board
              <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild className="w-full" variant="secondary">
            <Link href={`/dashboard/branches/${branch.id}/qr`}>
              <QrCode className="size-4" />
              QR poster
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-muted/50 rounded-lg px-2 py-2">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
