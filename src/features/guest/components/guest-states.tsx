import { AlertCircle, Clock, PauseCircle, XCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import Link from "next/link";

type GuestErrorStateProps = {
  title: string;
  message: string;
  actionHref?: string;
  actionLabel?: string;
};

export function GuestErrorState({ title, message, actionHref, actionLabel }: GuestErrorStateProps) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-12 text-center">
      <div className="bg-destructive/10 text-destructive flex size-14 items-center justify-center rounded-full">
        <AlertCircle className="size-7" />
      </div>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground text-sm">{message}</p>
      {actionHref ? (
        <Button asChild variant="outline">
          <Link href={actionHref}>{actionLabel ?? "Go back"}</Link>
        </Button>
      ) : null}
    </div>
  );
}

export function QueueClosedState({
  branchName,
  joinHref,
  message,
}: {
  branchName: string;
  joinHref: string;
  message?: string;
}) {
  return (
    <GuestErrorState
      title="Queue is closed"
      message={
        message ??
        `${branchName} is not accepting new customers right now. Please check back later.`
      }
      actionHref={joinHref}
      actionLabel="Refresh"
    />
  );
}

export function TicketCompletedState({ branchName }: { branchName: string }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <Alert className="border-emerald-500/30 bg-emerald-500/5">
        <AlertDescription className="text-emerald-800 dark:text-emerald-300">
          Visit complete at {branchName}. Thank you — you may close this page.
        </AlertDescription>
      </Alert>
    </div>
  );
}

export function TicketExpiredState({ branchName }: { branchName: string }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <Alert>
        <Clock className="size-4" />
        <AlertDescription>
          Your ticket at {branchName} is no longer active. Thank you for visiting.
        </AlertDescription>
      </Alert>
    </div>
  );
}

export function TicketCancelledState() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <Alert variant="destructive">
        <XCircle className="size-4" />
        <AlertDescription>This ticket was cancelled or marked as no-show.</AlertDescription>
      </Alert>
    </div>
  );
}

export function QueuePausedBanner() {
  return (
    <Alert>
      <PauseCircle className="size-4" />
      <AlertDescription>
        The queue is temporarily paused. Your spot is saved — please wait.
      </AlertDescription>
    </Alert>
  );
}

export function GuestConnectionBanner({ isOffline }: { isOffline: boolean }) {
  if (!isOffline) return null;

  return (
    <Alert className="border-amber-500/50 bg-amber-500/10">
      <AlertDescription className="text-amber-800 dark:text-amber-300">
        You&apos;re offline. Showing last known status — reconnecting…
      </AlertDescription>
    </Alert>
  );
}
