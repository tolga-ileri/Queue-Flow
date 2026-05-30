"use client";

import { Bell, BellOff, Loader2 } from "lucide-react";
import { usePushNotifications } from "@/features/guest/hooks/use-push-notifications";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type PushNotificationPromptProps = {
  ticketId: string;
  guestToken: string;
};

export function PushNotificationPrompt({ ticketId, guestToken }: PushNotificationPromptProps) {
  const push = usePushNotifications({ ticketId, guestToken });

  if (push.permission === "unsupported") {
    return (
      <Alert>
        <BellOff className="size-4" />
        <AlertDescription>
          Push notifications aren&apos;t supported in this browser. Keep this page open for live
          updates.
        </AlertDescription>
      </Alert>
    );
  }

  if (push.isSubscribed) {
    return (
      <Alert className="border-emerald-500/40 bg-emerald-500/10">
        <Bell className="size-4 text-emerald-600" />
        <AlertDescription className="text-emerald-800 dark:text-emerald-300">
          Notifications enabled — we&apos;ll alert you when you&apos;re almost up and when your
          ticket is called.
        </AlertDescription>
      </Alert>
    );
  }

  if (push.permission === "denied") {
    return (
      <Alert variant="destructive">
        <BellOff className="size-4" />
        <AlertDescription>
          Notifications are blocked. Enable them in your browser settings to get called when
          it&apos;s your turn.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="bg-muted/40 space-y-3 rounded-lg border p-4">
      <div className="flex items-start gap-3">
        <Bell className="text-primary mt-0.5 size-5 shrink-0" />
        <div className="space-y-1 text-sm">
          <p className="font-medium">Get notified when it&apos;s your turn</p>
          <p className="text-muted-foreground">
            We&apos;ll send a push when 3 or fewer customers are ahead, when your ticket is called,
            and if the queue pauses.
          </p>
        </div>
      </div>

      {push.error ? (
        <Alert variant="destructive">
          <AlertDescription>{push.error}</AlertDescription>
        </Alert>
      ) : null}

      {push.permission === "unconfigured" ? (
        <p className="text-muted-foreground text-xs">
          Server push is not configured — live updates still work on this page.
        </p>
      ) : (
        <Button
          type="button"
          size="sm"
          className="w-full sm:w-auto"
          disabled={push.isLoading}
          onClick={() => void push.enableNotifications()}
        >
          {push.isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Enabling…
            </>
          ) : (
            <>
              <Bell className="size-4" />
              Enable notifications
            </>
          )}
        </Button>
      )}
    </div>
  );
}
