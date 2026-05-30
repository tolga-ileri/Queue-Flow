import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { auth } from "@/lib/auth";
import { getMembershipForBusiness } from "@/lib/auth/memberships";
import { getBranchQrData } from "@/lib/services/qr-service";

type RouteParams = { params: Promise<{ branchId: string }> };

export async function GET(request: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const businessId = session.user.activeBusinessId;
  if (!businessId) {
    return NextResponse.json({ error: "No active business" }, { status: 400 });
  }

  const membership = getMembershipForBusiness(session.user.memberships, businessId);
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { branchId } = await params;
  const { searchParams } = new URL(request.url);
  const queueSlug = searchParams.get("queue");

  const data = await getBranchQrData(branchId, businessId);
  if (!data) {
    return NextResponse.json({ error: "Branch not found" }, { status: 404 });
  }

  const queue =
    (queueSlug ? data.queues.find((q) => q.queueSlug === queueSlug) : null) ??
    data.queues.find((q) => q.queueId === data.defaultQueueId) ??
    data.queues[0];

  if (!queue) {
    return NextResponse.json({ error: "No queue available" }, { status: 404 });
  }

  const png = await QRCode.toBuffer(queue.joinUrl, {
    type: "png",
    width: 1024,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  const fileName = `queueflow-${data.branch.slug}-${queue.queueSlug}.png`;

  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
