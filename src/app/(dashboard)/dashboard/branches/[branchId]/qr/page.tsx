import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireBusinessSession } from "@/lib/auth/session";
import { fetchBranchQrData } from "@/features/qr/actions/qr-actions";
import { BranchQrGenerator } from "@/features/qr/components/branch-qr-generator";
import { PageHeader } from "@/features/dashboard/components/page-header";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

type BranchQrPageProps = {
  params: Promise<{ branchId: string }>;
};

export default async function BranchQrPage({ params }: BranchQrPageProps) {
  await requireBusinessSession();
  const { branchId } = await params;
  const data = await fetchBranchQrData(branchId);

  if (!data) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="QR poster"
        description={`Generate and download a print-ready QR code for ${data.branch.name}.`}
      >
        <Button variant="outline" size="sm" asChild>
          <Link href="/dashboard/branches">
            <ArrowLeft className="size-4" />
            Branches
          </Link>
        </Button>
      </PageHeader>

      {data.queues.length === 0 ? (
        <Alert>
          <AlertDescription>
            Add at least one queue to this branch before generating QR codes.
          </AlertDescription>
        </Alert>
      ) : (
        <BranchQrGenerator data={data} branchId={branchId} />
      )}
    </div>
  );
}
