"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { openQueueSessionAction } from "@/features/queues/actions/queue-actions";
import { Button } from "@/components/ui/button";

type OpenQueueSessionButtonProps = {
  queueId: string;
  branchId: string;
  label?: string;
  className?: string;
};

export function OpenQueueSessionButton({
  queueId,
  branchId,
  label = "Open queue session",
  className,
}: OpenQueueSessionButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      className={className}
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          const result = await openQueueSessionAction(queueId, branchId);
          if (!result.success) {
            toast.error(result.error);
            return;
          }
          toast.success("Queue session is now open for customers");
          router.refresh();
        });
      }}
    >
      <Play className="size-4" />
      {isPending ? "Opening…" : label}
    </Button>
  );
}
