import type { Queue, QueueSession, QueueTicket, TicketStatus } from "@prisma/client";

export type QueueBoard = {
  queue: Queue;
  session: QueueSession;
  tickets: QueueTicket[];
};

export type QueueTicketWithWait = QueueTicket & {
  waitingAhead: number;
};

export type { Queue, QueueSession, QueueTicket, TicketStatus };
