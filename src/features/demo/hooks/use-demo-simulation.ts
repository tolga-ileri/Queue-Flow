"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { triggerDemoJoin } from "@/features/demo/actions/demo-actions";

type UseDemoSimulationOptions = {
  queueId: string;
  branchId: string;
  enabled: boolean;
  intervalMs?: number;
};

export function useDemoSimulation({
  queueId,
  branchId,
  enabled,
  intervalMs = 12_000,
}: UseDemoSimulationOptions) {
  const [joinCount, setJoinCount] = useState(0);
  const busyRef = useRef(false);

  const runJoin = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const result = await triggerDemoJoin(queueId, branchId);
      if (result.success) {
        setJoinCount((c) => c + 1);
        toast.info(`Demo customer joined — ${result.data.displayCode}`, {
          description: "Simulated queue activity for presentation",
        });
      } else if (result.code !== "CAPACITY_FULL") {
        toast.error(result.error);
      }
    } finally {
      busyRef.current = false;
    }
  }, [queueId, branchId]);

  useEffect(() => {
    if (!enabled) return;

    const tick = () => {
      void runJoin();
    };

    const id = window.setInterval(tick, intervalMs + Math.random() * 4000);
    return () => window.clearInterval(id);
  }, [enabled, intervalMs, runJoin]);

  return { joinCount, triggerOnce: runJoin };
}
