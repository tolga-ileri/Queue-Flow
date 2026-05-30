const DEVICE_ID_KEY = "queueflow:device-session-id";
const TICKET_PREFIX = "queueflow:guest-ticket:";

export type PersistedGuestTicket = {
  ticketId: string;
  guestToken: string;
  sessionId: string;
  queueId: string;
  branchId: string;
  branchSlug: string;
  businessSlug: string;
  queueSlug: string;
  savedAt: string;
};

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/** Stable anonymous device id — used for duplicate ticket prevention per browser. */
export function getDeviceSessionId(): string {
  if (!isBrowser()) return "";

  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

function ticketKey(branchId: string): string {
  return `${TICKET_PREFIX}${branchId}`;
}

export function saveGuestTicket(ticket: PersistedGuestTicket): void {
  if (!isBrowser()) return;
  localStorage.setItem(ticketKey(ticket.branchId), JSON.stringify(ticket));
}

export function getGuestTicket(branchId: string): PersistedGuestTicket | null {
  if (!isBrowser()) return null;

  const raw = localStorage.getItem(ticketKey(branchId));
  if (!raw) return null;

  try {
    return JSON.parse(raw) as PersistedGuestTicket;
  } catch {
    return null;
  }
}

export function getGuestTicketByTicketId(ticketId: string): PersistedGuestTicket | null {
  if (!isBrowser()) return null;

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(TICKET_PREFIX)) continue;
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as PersistedGuestTicket;
      if (parsed.ticketId === ticketId) return parsed;
    } catch {
      continue;
    }
  }
  return null;
}

export function clearGuestTicket(branchId: string): void {
  if (!isBrowser()) return;
  localStorage.removeItem(ticketKey(branchId));
}

/** One-time token handoff from join redirect — consumed then cleared. */
const PENDING_TOKEN_KEY = "queueflow:pending-guest-token";

export function stashPendingGuestToken(ticketId: string, guestToken: string): void {
  if (!isBrowser()) return;
  sessionStorage.setItem(PENDING_TOKEN_KEY, JSON.stringify({ ticketId, guestToken }));
}

export function consumePendingGuestToken(ticketId: string): string | null {
  if (!isBrowser()) return null;

  const raw = sessionStorage.getItem(PENDING_TOKEN_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as { ticketId: string; guestToken: string };
    sessionStorage.removeItem(PENDING_TOKEN_KEY);
    if (parsed.ticketId !== ticketId) return null;
    return parsed.guestToken;
  } catch {
    return null;
  }
}

export function resolveGuestToken(ticketId: string, branchId?: string): string | null {
  const pending = consumePendingGuestToken(ticketId);
  if (pending) return pending;

  if (branchId) {
    const stored = getGuestTicket(branchId);
    if (stored?.ticketId === ticketId) return stored.guestToken;
  }

  const byId = getGuestTicketByTicketId(ticketId);
  return byId?.ticketId === ticketId ? byId.guestToken : null;
}
