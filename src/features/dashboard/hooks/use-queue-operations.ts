"use client";



import { useCallback, useMemo, useTransition } from "react";

import { toast } from "sonner";

import {

  callNextInQueue,

  completeQueueTicket,

  cancelQueueTicket,

  pauseSession,

  resumeSession,

} from "@/features/queues/actions/queue-actions";

import { useQueueStore } from "@/features/queues/stores/queue-store";

import { deserializeTicketFromClient } from "@/lib/serialize/client-props";

import type { QueueTicket } from "@prisma/client";



type UseQueueOperationsOptions = {

  queueId: string;

  sessionId: string;

  branchId: string;

  onError?: (message: string) => void;

};



export function useQueueOperations({

  queueId,

  sessionId,

  branchId,

  onError,

}: UseQueueOperationsOptions) {

  const [isPending, startTransition] = useTransition();

  const tickets = useQueueStore((s) => s.tickets);

  const sessionPaused = useQueueStore((s) => s.sessionPaused);

  const optimisticUpdateTicket = useQueueStore((s) => s.optimisticUpdateTicket);

  const reconcileTicket = useQueueStore((s) => s.reconcileTicket);

  const rollbackTicket = useQueueStore((s) => s.rollbackTicket);

  const setSessionPaused = useQueueStore((s) => s.setSessionPaused);



  const waitingTickets = useMemo(

    () => tickets.filter((t) => t.status === "WAITING"),

    [tickets],

  );



  const activeTicket = useMemo(

    () => tickets.find((t) => t.status === "CALLED" || t.status === "SERVING") ?? null,

    [tickets],

  );



  const callNext = useCallback(() => {

    if (sessionPaused || isPending || activeTicket) return;



    startTransition(async () => {

      const result = await callNextInQueue(queueId, branchId);

      if (!result.success) {

        onError?.(result.error);

        toast.error(result.error);

        return;

      }

      if (result.data) {

        reconcileTicket(deserializeTicketFromClient(result.data));

        toast.success(`Called ${result.data.displayCode}`, {

          description: result.data.customerName ?? undefined,

        });

      } else {

        toast.info("No one waiting in the queue");

      }

    });

  }, [

    activeTicket,

    sessionPaused,

    isPending,

    reconcileTicket,

    queueId,

    branchId,

    onError,

  ]);



  const completeCurrent = useCallback(() => {

    if (!activeTicket || isPending) return;

    const id = activeTicket.id;

    const code = activeTicket.displayCode;



    optimisticUpdateTicket(id, { status: "COMPLETED", completedAt: new Date() });



    startTransition(async () => {

      const result = await completeQueueTicket(id, queueId, branchId);

      if (!result.success) {

        rollbackTicket(id);

        onError?.(result.error);

        toast.error(result.error);

      } else {

        reconcileTicket(deserializeTicketFromClient(result.data));

        toast.success(`Completed ${code}`);

      }

    });

  }, [activeTicket, isPending, optimisticUpdateTicket, rollbackTicket, reconcileTicket, queueId, branchId, onError]);



  const cancelCurrent = useCallback(() => {

    if (!activeTicket || isPending) return;

    if (!window.confirm(`Cancel ticket ${activeTicket.displayCode}?`)) return;

    const id = activeTicket.id;



    optimisticUpdateTicket(id, { status: "CANCELLED", completedAt: new Date() });



    startTransition(async () => {

      const result = await cancelQueueTicket(id, queueId, branchId);

      if (!result.success) {

        rollbackTicket(id);

        onError?.(result.error);

        toast.error(result.error);

      } else {

        reconcileTicket(deserializeTicketFromClient(result.data));

        toast.success("Ticket cancelled");

      }

    });

  }, [activeTicket, isPending, optimisticUpdateTicket, rollbackTicket, reconcileTicket, queueId, branchId, onError]);



  const cancelWaiting = useCallback(

    (ticket: QueueTicket) => {

      if (isPending) return;

      if (!window.confirm(`Remove ${ticket.displayCode} from the queue?`)) return;



      optimisticUpdateTicket(ticket.id, { status: "CANCELLED", completedAt: new Date() });



      startTransition(async () => {

        const result = await cancelQueueTicket(ticket.id, queueId, branchId);

        if (!result.success) {

          rollbackTicket(ticket.id);

          onError?.(result.error);

          toast.error(result.error);

        } else {

          reconcileTicket(deserializeTicketFromClient(result.data));

          toast.success(`${ticket.displayCode} removed`);

        }

      });

    },

    [isPending, optimisticUpdateTicket, rollbackTicket, reconcileTicket, queueId, branchId, onError],

  );



  const pause = useCallback(() => {

    if (isPending) return;

    setSessionPaused(true);

    startTransition(async () => {

      const result = await pauseSession(sessionId, queueId, branchId);

      if (!result.success) {

        setSessionPaused(false);

        onError?.(result.error);

        toast.error(result.error);

      } else {

        toast.success("Queue paused");

      }

    });

  }, [sessionId, queueId, branchId, isPending, setSessionPaused, onError]);



  const resume = useCallback(() => {

    if (isPending) return;

    setSessionPaused(false);

    startTransition(async () => {

      const result = await resumeSession(sessionId, queueId, branchId);

      if (!result.success) {

        setSessionPaused(true);

        onError?.(result.error);

        toast.error(result.error);

      } else {

        toast.success("Queue resumed");

      }

    });

  }, [sessionId, queueId, branchId, isPending, setSessionPaused, onError]);



  return {

    callNext,

    completeCurrent,

    cancelCurrent,

    cancelWaiting,

    pause,

    resume,

    isPending,

    hasWaiting: waitingTickets.length > 0,

    waitingTickets,

    waitingCount: waitingTickets.length,

    activeTicket,

    sessionPaused,

  };

}

