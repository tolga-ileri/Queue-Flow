"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Square } from "lucide-react";
import { toast } from "sonner";
import { closeQueueSessionAction } from "@/features/workspace/actions/workspace-actions";
import { Button } from "@/components/ui/button";

type CloseQueueSessionButtonProps = {
  sessionId: string;
  branchId: string;
  className?: string;
};

export function CloseQueueSessionButton({
  sessionId,
  branchId,
  className,
}: CloseQueueSessionButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          const result = await closeQueueSessionAction(sessionId, branchId);
          if (!result.success) {
            toast.error(result.error);
            return;
          }
          toast.success("Queue session closed");
          router.refresh();
        });
      }}
    >
      <Square className="size-4" />
      {isPending ? "Closing…" : "Close session"}
    </Button>
  );
}
