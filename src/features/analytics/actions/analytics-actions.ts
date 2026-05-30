"use server";

import { requireBusinessSession } from "@/lib/auth/session";
import {
  getAnalyticsReport,
  type AnalyticsDateRangeInput,
  type AnalyticsReport,
} from "@/lib/services/analytics-service";
import type { ApiResult } from "@/types";

export async function fetchAnalyticsReport(
  range: AnalyticsDateRangeInput = { days: 7 },
): Promise<ApiResult<AnalyticsReport>> {
  try {
    const session = await requireBusinessSession();
    const report = await getAnalyticsReport(session.membership.businessId, range);
    return { success: true, data: report };
  } catch {
    return { success: false, error: "Unable to load analytics", code: "FORBIDDEN" };
  }
}

export type { AnalyticsReport, AnalyticsDateRangeInput };
