"use client";

import { useMemo, useRef, useState } from "react";
import { ExternalLink, QrCode, Download } from "lucide-react";
import Link from "next/link";
import type { BranchQrData } from "@/lib/services/qr-service";
import { QrPosterPreview } from "@/features/qr/components/qr-poster-preview";
import { QrDownloadButton } from "@/features/qr/components/qr-download-button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { OpenQueueSessionButton } from "@/features/queues/components/open-queue-session-button";
import { Button } from "@/components/ui/button";

type BranchQrGeneratorProps = {
  data: BranchQrData;
  branchId: string;
};

export function BranchQrGenerator({ data, branchId }: BranchQrGeneratorProps) {
  const posterRef = useRef<HTMLDivElement>(null);
  const [queueId, setQueueId] = useState(data.defaultQueueId ?? data.queues[0]?.queueId ?? "");

  const selected = useMemo(
    () => data.queues.find((q) => q.queueId === queueId) ?? data.queues[0],
    [data.queues, queueId],
  );

  if (data.queues.length === 0) {
    return (
      <Alert>
        <AlertDescription>
          This branch has no queues yet. Create a queue before generating a QR poster.
        </AlertDescription>
      </Alert>
    );
  }

  if (!selected) return null;

  const fileSlug = `${data.branch.slug}-${selected.queueSlug}`.replace(/[^a-z0-9-]/gi, "-");

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <QrCode className="text-primary size-5" />
            <h2 className="text-lg font-semibold">Branch QR code</h2>
          </div>
          <p className="text-muted-foreground text-sm">
            Generate a secure QR code that customers can scan to join this branch queue instantly.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="qr-queue">Queue</Label>
          <Select
            id="qr-queue"
            value={queueId}
            onChange={(e) => setQueueId(e.target.value)}
          >
            {data.queues.map((queue) => (
              <option key={queue.queueId} value={queue.queueId}>
                {queue.queueName}
              </option>
            ))}
          </Select>
        </div>

        <div className="bg-muted/40 space-y-2 rounded-lg border p-4">
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Join URL
          </p>
          <p className="font-mono text-sm break-all">{selected.joinUrl}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {selected.sessionStatus !== "ACTIVE" ? (
              <Badge variant="warning">
                {selected.sessionStatus === "PAUSED" ? "Queue paused" : "Session not open"}
              </Badge>
            ) : (
              <Badge variant="success">Session open</Badge>
            )}
            {selected.qrCodeRecord ? (
              <Badge variant="outline">
                {selected.qrCodeRecord.scanCount} scans recorded
              </Badge>
            ) : null}
          </div>
        </div>

        {selected.sessionStatus !== "ACTIVE" ? (
          <Alert>
            <AlertDescription className="space-y-3">
              <p>
                Customers cannot join until this queue session is open. Open the session before
                printing or sharing the QR code.
              </p>
              <OpenQueueSessionButton queueId={selected.queueId} branchId={branchId} />
            </AlertDescription>
          </Alert>
        ) : null}

        {!selected.allowQrJoin ? (
          <Alert variant="destructive">
            <AlertDescription>QR join is disabled for this queue in settings.</AlertDescription>
          </Alert>
        ) : null}

        <QrDownloadButton
          posterRef={posterRef}
          joinUrl={selected.joinUrl}
          fileName={`queueflow-${fileSlug}`}
        />

        <Button variant="ghost" size="sm" asChild>
          <a
            href={`/api/branches/${data.branch.id}/qr?queue=${encodeURIComponent(selected.queueSlug)}`}
            download
          >
            <Download className="size-4" />
            Download QR only (PNG)
          </a>
        </Button>

        <Button variant="outline" asChild>
          <Link href={selected.joinPath} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" />
            Preview join page
          </Link>
        </Button>
      </div>

      <div className="space-y-3">
        <p className="text-muted-foreground text-center text-sm">Poster preview — print ready</p>
        <QrPosterPreview
          ref={posterRef}
          joinUrl={selected.joinUrl}
          branchName={data.branch.name}
          queueName={selected.queueName}
          businessName={data.business.name}
          subtitle={data.branch.city ?? data.branch.addressLine1}
        />
      </div>
    </div>
  );
}
