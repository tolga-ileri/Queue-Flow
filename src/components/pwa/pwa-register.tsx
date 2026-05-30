"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/pwa/push-client";

/** Registers the PWA service worker on mount (no push permission prompt). */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    void registerServiceWorker();
  }, []);

  return null;
}
