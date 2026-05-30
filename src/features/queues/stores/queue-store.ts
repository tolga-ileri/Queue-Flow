import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import type { Queue, QueueSession, QueueTicket, TicketStatus } from "@prisma/client";
import type { ConnectionStatus } from "@/lib/realtime/socket-client";
import type { PositionUpdate } from "@/lib/realtime/types";
import { isNewerTicket } from "@/lib/realtime/queue-sync";

type OptimisticSnapshot = {
  ticketId: string;
  previous: QueueTicket;
};

type QueueStoreState = {
  queue: Queue | null;
  session: QueueSession | null;
  tickets: QueueTicket[];
  connectionStatus: ConnectionStatus;
  syncError: string | null;
  sessionPaused: boolean;
  lastSyncedAt: string | null;
  /** Ticket IDs with in-flight optimistic mutations */
  pendingMutations: Record<string, true>;
  optimisticSnapshots: Record<string, OptimisticSnapshot>;
};

type ApplyTicketUpdateOptions = {
  removeIfInactive?: boolean;
};

type QueueStoreActions = {
  hydrate: (queue: Queue, session: QueueSession, tickets: QueueTicket[]) => void;
  applySnapshot: (queue: Queue, session: QueueSession, tickets: QueueTicket[]) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setSyncError: (error: string | null) => void;
  setSessionPaused: (paused: boolean) => void;
  applyTicketUpdate: (ticket: QueueTicket, options?: ApplyTicketUpdateOptions) => void;
  applyTicketInsert: (ticket: QueueTicket) => void;
  applyTicketRemove: (ticketId: string) => void;
  applyPositionUpdates: (updates: PositionUpdate[]) => void;
  optimisticUpdateTicket: (ticketId: string, patch: Partial<QueueTicket>) => void;
  reconcileTicket: (ticket: QueueTicket) => void;
  rollbackTicket: (ticketId: string) => void;
  markPending: (ticketId: string) => void;
  clearPending: (ticketId: string) => void;
  reset: () => void;
};

const initialState: QueueStoreState = {
  queue: null,
  session: null,
  tickets: [],
  connectionStatus: "idle",
  syncError: null,
  sessionPaused: false,
  lastSyncedAt: null,
  pendingMutations: {},
  optimisticSnapshots: {},
};

const INACTIVE_STATUSES: TicketStatus[] = ["COMPLETED", "CANCELLED", "NO_SHOW", "SKIPPED"];

function hasPendingMutations(pending: Record<string, true>): boolean {
  return Object.keys(pending).length > 0;
}

export const useQueueStore = create<QueueStoreState & QueueStoreActions>()(
  immer((set) => ({
    ...initialState,

    hydrate: (queue, session, tickets) =>
      set((state) => {
        state.queue = queue;
        state.session = session;
        state.tickets = tickets;
        state.sessionPaused = session.status === "PAUSED";
        state.lastSyncedAt = new Date().toISOString();
        state.syncError = null;
      }),

    applySnapshot: (queue, session, tickets) =>
      set((state) => {
        state.queue = queue;
        state.session = session;
        state.sessionPaused = session.status === "PAUSED";

        if (!hasPendingMutations(state.pendingMutations)) {
          state.tickets = tickets;
        } else {
          const incoming = new Map(tickets.map((t) => [t.id, t]));
          const merged: QueueTicket[] = [];

          for (const ticket of tickets) {
            if (state.pendingMutations[ticket.id]) {
              const local = state.tickets.find((t) => t.id === ticket.id);
              merged.push(local ?? ticket);
            } else {
              merged.push(ticket);
            }
          }

          for (const local of state.tickets) {
            if (state.pendingMutations[local.id] && !incoming.has(local.id)) {
              merged.push(local);
            }
          }

          merged.sort((a, b) => a.position - b.position);
          state.tickets = merged;
        }

        state.lastSyncedAt = new Date().toISOString();
        state.syncError = null;
      }),

    setConnectionStatus: (status) =>
      set((state) => {
        state.connectionStatus = status;
        if (status === "connected") state.syncError = null;
      }),

    setSyncError: (error) =>
      set((state) => {
        state.syncError = error;
      }),

    setSessionPaused: (paused) =>
      set((state) => {
        state.sessionPaused = paused;
      }),

    applyTicketUpdate: (ticket, options) =>
      set((state) => {
        if (state.pendingMutations[ticket.id]) return;

        const index = state.tickets.findIndex((t) => t.id === ticket.id);
        const local = index === -1 ? undefined : state.tickets[index];
        if (!isNewerTicket(ticket, local)) return;

        if (options?.removeIfInactive && INACTIVE_STATUSES.includes(ticket.status)) {
          state.tickets = state.tickets.filter((t) => t.id !== ticket.id);
        } else if (index === -1) {
          state.tickets.push(ticket);
          state.tickets.sort((a, b) => a.position - b.position);
        } else {
          state.tickets[index] = ticket;
        }

        state.lastSyncedAt = new Date().toISOString();
      }),

    applyTicketInsert: (ticket) =>
      set((state) => {
        if (state.tickets.some((t) => t.id === ticket.id)) return;
        state.tickets.push(ticket);
        state.tickets.sort((a, b) => a.position - b.position);
        state.lastSyncedAt = new Date().toISOString();
      }),

    applyTicketRemove: (ticketId) =>
      set((state) => {
        state.tickets = state.tickets.filter((t) => t.id !== ticketId);
        state.lastSyncedAt = new Date().toISOString();
      }),

    applyPositionUpdates: (updates) =>
      set((state) => {
        for (const update of updates) {
          if (state.pendingMutations[update.ticketId]) continue;
          const index = state.tickets.findIndex((t) => t.id === update.ticketId);
          if (index === -1) continue;
          const ticket = state.tickets[index]!;
          ticket.estimatedWaitMinutes = update.estimatedWaitMinutes;
          if (update.position != null) ticket.position = update.position;
        }
        state.lastSyncedAt = new Date().toISOString();
      }),

    optimisticUpdateTicket: (ticketId, patch) =>
      set((state) => {
        const index = state.tickets.findIndex((t) => t.id === ticketId);
        if (index === -1) return;

        const current = state.tickets[index]!;
        if (!state.optimisticSnapshots[ticketId]) {
          state.optimisticSnapshots[ticketId] = {
            ticketId,
            previous: { ...current },
          };
        }

        Object.assign(state.tickets[index]!, patch);
        state.pendingMutations[ticketId] = true;
      }),

    reconcileTicket: (ticket) =>
      set((state) => {
        const index = state.tickets.findIndex((t) => t.id === ticket.id);
        if (index !== -1) {
          state.tickets[index] = ticket;
        } else if (!INACTIVE_STATUSES.includes(ticket.status)) {
          state.tickets.push(ticket);
          state.tickets.sort((a, b) => a.position - b.position);
        }
        delete state.pendingMutations[ticket.id];
        delete state.optimisticSnapshots[ticket.id];
        state.lastSyncedAt = new Date().toISOString();
      }),

    rollbackTicket: (ticketId) =>
      set((state) => {
        const snapshot = state.optimisticSnapshots[ticketId];
        if (snapshot) {
          const index = state.tickets.findIndex((t) => t.id === ticketId);
          if (index !== -1) {
            state.tickets[index] = snapshot.previous;
          }
          delete state.optimisticSnapshots[ticketId];
        }
        delete state.pendingMutations[ticketId];
      }),

    markPending: (ticketId) =>
      set((state) => {
        state.pendingMutations[ticketId] = true;
      }),

    clearPending: (ticketId) =>
      set((state) => {
        delete state.pendingMutations[ticketId];
      }),

    reset: () =>
      set(() => ({
        ...initialState,
        pendingMutations: {},
        optimisticSnapshots: {},
      })),
  })),
);

/** Select raw tickets — derive filtered lists in components with useMemo. */
export const selectTickets = (state: QueueStoreState) => state.tickets;

export const selectActiveTicket = (state: QueueStoreState) =>
  state.tickets.find((t) => t.status === "CALLED" || t.status === "SERVING") ?? null;

export const selectIsOffline = (state: QueueStoreState) =>
  state.connectionStatus === "disconnected" || state.connectionStatus === "reconnecting";

export const selectQueuePosition = (guestToken: string) => (state: QueueStoreState) => {
  const ticket = state.tickets.find((t) => t.guestToken === guestToken);
  if (!ticket) return null;
  const waitingAhead = state.tickets.filter(
    (t) => t.status === "WAITING" && t.position < ticket.position,
  ).length;
  return { ticket, waitingAhead };
};

/** @deprecated Derive waiting tickets with useMemo from selectTickets */
export const selectWaitingTickets = (state: QueueStoreState) =>
  state.tickets.filter((t) => t.status === "WAITING");

export type { QueueStoreState, QueueStoreActions, TicketStatus };
