import { assertCanOperate } from "@/lib/auth/guards";
import type { AuthSession } from "@/lib/auth/session";
import type { ApiResult } from "@/types";

export function assertQueueOperator(
  session: AuthSession,
  businessId: string,
): ApiResult<void> | null {
  try {
    assertCanOperate(session, businessId);
    return null;
  } catch {
    return { success: false, error: "Operator access required", code: "FORBIDDEN" };
  }
}
