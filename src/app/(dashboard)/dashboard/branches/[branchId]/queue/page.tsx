import { notFound, redirect } from "next/navigation";

import { requireBusinessSession } from "@/lib/auth/session";

import { assertCanOperate } from "@/lib/auth/guards";

import { fetchBranch, fetchBranchQueues } from "@/features/dashboard/actions/dashboard-actions";

import { fetchQueueBoard } from "@/features/queues/actions/queue-actions";

import { QueueOperatorWorkspace } from "@/features/dashboard/components/queue-operator-workspace";

import {

  serializeBranch,

  serializeQueueWithLiveCount,

  type ClientBoardData,

} from "@/lib/serialize/client-props";



type BranchQueuePageProps = {

  params: Promise<{ branchId: string }>;

  searchParams: Promise<{ queue?: string }>;

};



export default async function BranchQueuePage({ params, searchParams }: BranchQueuePageProps) {

  const session = await requireBusinessSession();

  const { branchId } = await params;

  const { queue: queueParam } = await searchParams;



  try {

    assertCanOperate(session, session.membership.businessId);

  } catch {

    redirect("/dashboard?error=forbidden");

  }



  const branch = await fetchBranch(branchId);

  if (!branch) notFound();



  const queues = await fetchBranchQueues(branchId);

  if (!queues) notFound();



  const defaultQueue =

    queues.find((q) => q.id === queueParam) ??

    queues.find((q) => q.status === "OPEN") ??

    queues[0];



  const boardResult = defaultQueue ? await fetchQueueBoard(defaultQueue.id) : null;



  let initialBoard: ClientBoardData | null = null;

  if (boardResult?.success) {

    initialBoard = {

      queue: boardResult.data.queue,

      session: boardResult.data.session,

      tickets: boardResult.data.tickets,

    };

  }



  return (

    <QueueOperatorWorkspace

      branch={serializeBranch(branch)}

      queues={queues.map(serializeQueueWithLiveCount)}

      initialBoard={initialBoard}

      initialQueueId={defaultQueue?.id ?? null}

      userRole={session.membership.role}

    />

  );

}

