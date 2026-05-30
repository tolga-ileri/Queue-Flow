"use server";

import { z } from "zod";
import { guestJoinQueue, getGuestTicketView, resolveJoinFromRequest } from "@/lib/services/join-service";
import { mapServerGeofenceError } from "@/lib/geofence/messages";
import type { ApiResult } from "@/types";
import type { GuestJoinResult, GuestTicketView, JoinContext } from "@/lib/services/join-service";

const joinSchema = z.object({
  queueId: z.string().uuid(),
  customerName: z.string().min(2, "Please enter your name.").max(80),
  customerPhone: z.string().optional(),
  deviceSessionId: z.string().uuid(),
  qrCode: z.string().optional(),
  joinLatitude: z.number().optional(),
  joinLongitude: z.number().optional(),
});

export type JoinActionState = {
  error?: string;
  errorCode?: string;
  ticketId?: string;
  guestToken?: string;
};

export async function fetchJoinContext(params: {
  branchSlug: string;
  businessSlug?: string;
  queueSlug?: string;
  qrCode?: string;
}): Promise<JoinContext | null> {
  return resolveJoinFromRequest({
    branchSlug: params.branchSlug,
    businessSlug: params.businessSlug,
    queueSlug: params.queueSlug,
    code: params.qrCode,
  });
}

export async function joinQueueAsGuest(
  _prev: JoinActionState,
  formData: FormData,
): Promise<JoinActionState> {
  const parsed = joinSchema.safeParse({
    queueId: formData.get("queueId"),
    customerName: formData.get("customerName"),
    customerPhone: formData.get("phone") || undefined,
    deviceSessionId: formData.get("deviceSessionId"),
    qrCode: formData.get("qrCode") || undefined,
    joinLatitude: formData.get("latitude")
      ? Number(formData.get("latitude"))
      : undefined,
    joinLongitude: formData.get("longitude")
      ? Number(formData.get("longitude"))
      : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors.customerName?.[0] ?? "Invalid input." };
  }

  const result = await guestJoinQueue({
    queueId: parsed.data.queueId,
    customerName: parsed.data.customerName.trim(),
    customerPhone: parsed.data.customerPhone?.trim(),
    deviceSessionId: parsed.data.deviceSessionId,
    qrCode: parsed.data.qrCode,
    joinLatitude: parsed.data.joinLatitude,
    joinLongitude: parsed.data.joinLongitude,
    joinMethod: "QR",
  });

  if (!result.success) {
    return {
      error: mapServerGeofenceError(result.code ?? "", result.error),
      errorCode: result.code,
    };
  }

  return {
    ticketId: result.data.ticket.id,
    guestToken: result.data.ticket.guestToken,
  };
}

export async function fetchGuestTicketStatus(
  ticketId: string,
  guestToken: string,
): Promise<ApiResult<GuestTicketView>> {
  if (!guestToken) {
    return { success: false, error: "Missing guest token", code: "UNAUTHORIZED" };
  }
  return getGuestTicketView(ticketId, guestToken);
}

export type { GuestJoinResult, GuestTicketView, JoinContext };
