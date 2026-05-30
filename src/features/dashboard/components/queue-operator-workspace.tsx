"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { Plus, Settings2 } from "lucide-react";
import { DemoModePanel } from "@/features/demo/components/demo-mode-panel";
import { OpenQueueSessionButton } from "@/features/queues/components/open-queue-session-button";
import { CloseQueueSessionButton } from "@/features/queues/components/close-queue-session-button";
import { useRouter } from "next/navigation";
import { fetchQueueBoard } from "@/features/queues/actions/queue-actions";
import { useQueueRealtime } from "@/features/queues/hooks/use-queue-realtime";
import { useQueueOperations } from "@/features/dashboard/hooks/use-queue-operations";
import {
  deserializeBoardData,
  deserializeBranch,
  type ClientBoardData,
  type ClientBranch,
  type ClientQueueWithLiveCount,
} from "@/lib/serialize/client-props";
import { QueueConnectionIndicator } from "@/features/queues/components/connection-indicator";
import { QueueControls } from "@/features/dashboard/components/queue-controls";
import { CurrentTicketCard } from "@/features/dashboard/components/current-ticket-card";
import { UpcomingTicketsList } from "@/features/dashboard/components/upcoming-tickets-list";
import { QueueTicketsTable } from "@/features/dashboard/components/queue-tickets-table";
import { WaitingStatsCards } from "@/features/dashboard/components/waiting-stats-cards";
import { BranchStatusBadge, SessionStatusBadge } from "@/features/dashboard/components/status-badges";
import { BranchStatusSelect } from "@/features/dashboard/components/branch-status-select";
import { QueueForm } from "@/features/workspace/components/queue-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isManagementRole } from "@/lib/auth/roles";
import type { BusinessRole } from "@prisma/client";

type QueueOperatorWorkspaceProps = {
  branch: ClientBranch;
  queues: ClientQueueWithLiveCount[];
  initialBoard: ClientBoardData | null;
  initialQueueId: string | null;
  userRole: BusinessRole;
};

export function QueueOperatorWorkspace({
  branch: clientBranch,
  queues: clientQueues,
  initialBoard,
  initialQueueId,
  userRole,
}: QueueOperatorWorkspaceProps) {
  const router = useRouter();
  const branch = useMemo(() => deserializeBranch(clientBranch), [clientBranch]);

  const [activeQueueId, setActiveQueueId] = useState(initialQueueId ?? clientQueues[0]?.id ?? "");
  const [board, setBoard] = useState<ClientBoardData | null>(initialBoard);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSwitching, startSwitch] = useTransition();
  const [showCreateQueue, setShowCreateQueue] = useState(false);
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);

  const canManage = isManagementRole(userRole);
  const activeQueue = clientQueues.find((q) => q.id === activeQueueId);

  const switchQueue = useCallback(
    (queueId: string) => {
      if (queueId === activeQueueId) return;
      setActiveQueueId(queueId);
      setLoadError(null);
      setEditingQueueId(null);
      startSwitch(async () => {
        const result = await fetchQueueBoard(queueId);
        if (!result.success) {
          setBoard(null);
          setLoadError(result.error);
        } else {
          setBoard({
            queue: result.data.queue,
            session: result.data.session,
            tickets: result.data.tickets,
          });
        }
        router.replace(`/dashboard/branches/${branch.id}/queue?queue=${queueId}`, {
          scroll: false,
        });
      });
    },
    [activeQueueId, branch.id, router],
  );

  if (clientQueues.length === 0) {
    return (
      <div className="space-y-6">
        <BranchHeader branch={branch} canManage={canManage} />
        {canManage && showCreateQueue ? (
          <QueueForm
            branchId={branch.id}
            mode="create"
            onCancel={() => setShowCreateQueue(false)}
            onSuccess={() => setShowCreateQueue(false)}
          />
        ) : (
          <Card className="border-dashed">
            <CardHeader className="text-center">
              <CardTitle>No queues configured</CardTitle>
              <CardDescription>
                Create a queue so customers can join and staff can operate the board.
              </CardDescription>
            </CardHeader>
            {canManage ? (
              <CardContent className="flex justify-center pb-8">
                <Button type="button" onClick={() => setShowCreateQueue(true)}>
                  <Plus className="size-4" />
                  Create queue
                </Button>
              </CardContent>
            ) : (
              <CardContent className="pb-8 text-center">
                <p className="text-muted-foreground text-sm">
                  Contact a manager to configure queues for this branch.
                </p>
              </CardContent>
            )}
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <BranchHeader branch={branch} canManage={canManage} />
        <div className="flex flex-wrap gap-2">
          {canManage ? (
            <>
              <Button type="button" size="sm" variant="outline" onClick={() => setShowCreateQueue((v) => !v)}>
                <Plus className="size-4" />
                Add queue
              </Button>
              {activeQueue ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setEditingQueueId((id) => (id === activeQueueId ? null : activeQueueId))
                  }
                >
                  <Settings2 className="size-4" />
                  Manage queue
                </Button>
              ) : null}
            </>
          ) : null}
          {canManage ? <BranchStatusSelect branchId={branch.id} status={branch.status} /> : null}
        </div>
      </div>

      {showCreateQueue && canManage ? (
        <QueueForm
          branchId={branch.id}
          mode="create"
          onCancel={() => setShowCreateQueue(false)}
          onSuccess={() => setShowCreateQueue(false)}
        />
      ) : null}

      {editingQueueId && canManage && activeQueue ? (
        <QueueForm
          branchId={branch.id}
          mode="edit"
          initial={{
            id: activeQueue.id,
            name: activeQueue.name,
            description: activeQueue.description ?? undefined,
            avgServiceMinutes: activeQueue.avgServiceMinutes,
            maxCapacity: activeQueue.maxCapacity,
            status: activeQueue.status,
            allowQrJoin: activeQueue.allowQrJoin,
          }}
          onCancel={() => setEditingQueueId(null)}
          onSuccess={() => setEditingQueueId(null)}
        />
      ) : null}

      <Tabs value={activeQueueId} onValueChange={switchQueue}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          {clientQueues.map((q) => (
            <TabsTrigger key={q.id} value={q.id} className="shrink-0">
              {q.name}
              {q.waitingCount > 0 ? (
                <span className="bg-primary/15 text-primary ml-2 rounded-full px-2 py-0.5 text-xs tabular-nums">
                  {q.waitingCount}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>

        {clientQueues.map((q) => (
          <TabsContent key={q.id} value={q.id}>
            {isSwitching ? (
              <BoardSkeleton />
            ) : loadError || (!board && !isSwitching) ? (
              <NoSessionPanel
                branchId={branch.id}
                queueId={q.id}
                queueName={q.name}
                message={loadError ?? "No active queue session. Open a session to start serving customers."}
              />
            ) : board && board.queue.id === q.id ? (
              <QueueBoardPanel
                key={board.session.id}
                branchId={branch.id}
                board={board}
                onActionError={setActionError}
              />
            ) : (
              <Alert>
                <AlertDescription>No active session for this queue.</AlertDescription>
              </Alert>
            )}
          </TabsContent>
        ))}
      </Tabs>

      {actionError ? (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

function BranchHeader({
  branch,
  canManage,
}: {
  branch: ReturnType<typeof deserializeBranch>;
  canManage: boolean;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{branch.name}</h1>
        <BranchStatusBadge status={branch.status} />
      </div>
      <p className="text-muted-foreground mt-1 text-sm">
        Live queue operations{canManage ? " · manage queues and sessions below" : ""}
      </p>
    </div>
  );
}

function QueueBoardPanel({
  branchId,
  board: clientBoard,
  onActionError,
}: {
  branchId: string;
  board: ClientBoardData;
  onActionError: (msg: string) => void;
}) {
  const [demoMode, setDemoMode] = useState(false);
  const board = useMemo(() => deserializeBoardData(clientBoard), [clientBoard]);

  useQueueRealtime({
    queueId: board.queue.id,
    sessionId: board.session.id,
    initialQueue: board.queue,
    initialSession: board.session,
    initialTickets: board.tickets,
  });

  const ops = useQueueOperations({
    queueId: board.queue.id,
    sessionId: board.session.id,
    branchId,
    onError: onActionError,
  });

  return (
    <div className="space-y-6 transition-opacity duration-300">
      <div className="flex flex-wrap items-center gap-2">
        <SessionStatusBadge paused={ops.sessionPaused} />
        <QueueConnectionIndicator />
        <CloseQueueSessionButton sessionId={board.session.id} branchId={branchId} />
      </div>

      <DemoModePanel
        queueId={board.queue.id}
        branchId={branchId}
        enabled={demoMode}
        onEnabledChange={setDemoMode}
      />

      <WaitingStatsCards
        waitingCount={ops.waitingCount}
        avgServiceMinutes={board.queue.avgServiceMinutes}
        sessionStatus={board.session.status}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <CurrentTicketCard ticket={ops.activeTicket} />
        <QueueControls
          hasWaiting={ops.hasWaiting}
          hasActive={Boolean(ops.activeTicket)}
          sessionPaused={ops.sessionPaused}
          isPending={ops.isPending}
          onCallNext={ops.callNext}
          onComplete={ops.completeCurrent}
          onCancel={ops.cancelCurrent}
          onPause={ops.pause}
          onResume={ops.resume}
        />
      </div>

      <UpcomingTicketsList
        tickets={ops.waitingTickets.slice(0, 5)}
        onCancel={ops.cancelWaiting}
        isPending={ops.isPending}
      />

      <QueueTicketsTable onCancel={ops.cancelWaiting} />
    </div>
  );
}

function NoSessionPanel({
  branchId,
  queueId,
  queueName,
  message,
}: {
  branchId: string;
  queueId: string;
  queueName: string;
  message: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{queueName}</CardTitle>
        <CardDescription>{message}</CardDescription>
      </CardHeader>
      <CardContent>
        <OpenQueueSessionButton queueId={queueId} branchId={branchId} />
      </CardContent>
    </Card>
  );
}

function BoardSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
