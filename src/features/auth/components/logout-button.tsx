"use client";

import { useTransition } from "react";
import { signOut } from "next-auth/react";
import { LogOut, Loader2 } from "lucide-react";
import { useQueueStore } from "@/features/queues/stores/queue-store";
import { Button } from "@/components/ui/button";

const SIDEBAR_STORAGE_KEY = "qf-sidebar-collapsed";

type LogoutButtonProps = {
  className?: string;
  showLabel?: boolean;
};

export function LogoutButton({ className, showLabel = true }: LogoutButtonProps) {
  const [isPending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      useQueueStore.getState().reset();
      if (typeof window !== "undefined") {
        localStorage.removeItem(SIDEBAR_STORAGE_KEY);
      }
      await signOut({ callbackUrl: "/login", redirect: true });
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={isPending}
      className={className ?? "w-full justify-start"}
      onClick={handleSignOut}
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <LogOut className="size-4 shrink-0" />
      )}
      {showLabel ? <span className="ml-2">Sign out</span> : <span className="sr-only">Sign out</span>}
    </Button>
  );
}
