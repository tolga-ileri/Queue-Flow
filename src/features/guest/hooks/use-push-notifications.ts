"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchVapidPublicKey,
  isPushSupported,
  registerServiceWorker,
  savePushSubscription,
  subscribeToPush,
} from "@/lib/pwa/push-client";

export type PushPermissionState = "unsupported" | "default" | "granted" | "denied" | "unconfigured";

type UsePushNotificationsOptions = {
  ticketId: string;
  guestToken: string;
  enabled?: boolean;
};

export function usePushNotifications({
  ticketId,
  guestToken,
  enabled = true,
}: UsePushNotificationsOptions) {
  const [permission, setPermission] = useState<PushPermissionState>("default");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    if (!isPushSupported()) {
      setPermission("unsupported");
      return;
    }

    setPermission(Notification.permission as PushPermissionState);

    void fetchVapidPublicKey().then((key) => {
      if (!key && Notification.permission !== "granted") {
        setPermission("unconfigured");
      }
    });
  }, [enabled]);

  const enableNotifications = useCallback(async () => {
    if (!isPushSupported()) {
      setPermission("unsupported");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const vapidKey = await fetchVapidPublicKey();
      if (!vapidKey) {
        setPermission("unconfigured");
        setError("Push notifications are not configured on this server yet.");
        return;
      }

      const result = await Notification.requestPermission();
      setPermission(result as PushPermissionState);

      if (result !== "granted") {
        setError("Notification permission was denied.");
        return;
      }

      const registration = await registerServiceWorker();
      if (!registration) {
        setError("Could not register the app for notifications.");
        return;
      }

      const subscription = await subscribeToPush(registration, vapidKey);
      if (!subscription) {
        setError("Failed to create push subscription.");
        return;
      }

      const saved = await savePushSubscription({ ticketId, guestToken, subscription });
      if (!saved) {
        setError("Could not save your notification subscription.");
        return;
      }

      setIsSubscribed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enable notifications.");
    } finally {
      setIsLoading(false);
    }
  }, [ticketId, guestToken]);

  return {
    permission,
    isSubscribed,
    isLoading,
    error,
    isSupported: permission !== "unsupported",
    canSubscribe: permission === "default" || permission === "unconfigured",
    enableNotifications,
  };
}
