"use server";

import { requireBusinessSession } from "@/lib/auth/session";
import { getBranchById } from "@/lib/services/dashboard-service";
import { getBranchQrData, type BranchQrData } from "@/lib/services/qr-service";

export async function fetchBranchQrData(branchId: string): Promise<BranchQrData | null> {
  const session = await requireBusinessSession();
  const branch = await getBranchById(branchId, session.membership.businessId);
  if (!branch) return null;

  return getBranchQrData(branchId, session.membership.businessId);
}
