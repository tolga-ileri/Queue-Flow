"use client";

import { Wifi, WifiOff, Loader2, Radio } from "lucide-react";
import { useQueueStore, selectIsOffline } from "@/features/queues/stores/queue-store";
import { cn } from "@/lib/utils";

type ConnectionIndicatorProps = {
  className?: string;
};

/** Realtime connection status for queue views. */
export function QueueConnectionIndicator({ className }: ConnectionIndicatorProps) {
  const status = useQueueStore((s) => s.connectionStatus);
  const syncError = useQueueStore((s) => s.syncError);
  const isOffline = useQueueStore(selectIsOffline);

  if (status === "connected") {
    return (
      <div
        className={cn(
          "flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400",
          className,
        )}
        role="status"
      >
        <Radio className="size-3 animate-pulse" />
        Live
      </div>
    );
  }

  if (status === "idle") return null;

  const label =
    status === "connecting"
      ? "Connecting…"
      : status === "reconnecting"
        ? "Reconnecting…"
        : syncError ?? "Offline — showing last known state";

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border px-3 py-2 text-sm",
        isOffline
          ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400"
          : "border-border bg-muted text-muted-foreground",
        className,
      )}
      role="status"
    >
      {status === "connecting" || status === "reconnecting" ? (
        <Loader2 className="size-4 animate-spin" />
      ) : isOffline ? (
        <WifiOff className="size-4" />
      ) : (
        <Wifi className="size-4" />
      )}
      {label}
    </div>
  );
}
