import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMembershipForBusiness } from "@/lib/auth/memberships";
import {
  getAnalyticsReport,
  type AnalyticsDateRangeInput,
} from "@/lib/services/analytics-service";

export async function GET(request: Request) {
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

  const { searchParams } = new URL(request.url);
  const daysParam = searchParams.get("days");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  let range: AnalyticsDateRangeInput = { days: 7 };
  if (from && to) {
    range = { from, to };
  } else if (daysParam) {
    const days = Number.parseInt(daysParam, 10);
    if (!Number.isNaN(days)) range = { days };
  }

  const report = await getAnalyticsReport(businessId, range);

  return NextResponse.json(report, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
