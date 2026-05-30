"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const MOCK_TICKETS = ["A-104", "A-105", "A-106", "A-107", "A-108"];

export function QueueLiveMockup() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [called, setCalled] = useState<string | null>("A-103");

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveIndex((i) => (i + 1) % MOCK_TICKETS.length);
      setCalled(MOCK_TICKETS[(activeIndex + 1) % MOCK_TICKETS.length] ?? null);
    }, 2800);
    return () => window.clearInterval(id);
  }, [activeIndex]);

  return (
    <div className="relative mx-auto w-full max-w-md">
      <div
        className="absolute -inset-4 rounded-3xl opacity-60 blur-2xl"
        aria-hidden
        style={{
          background:
            "radial-gradient(circle at 50% 30%, oklch(0.75 0.14 230 / 0.35), transparent 70%)",
        }}
      />
      <div className="bg-card relative overflow-hidden rounded-2xl border shadow-xl">
        <div className="border-b bg-sky-600 px-4 py-3 text-white">
          <p className="text-xs font-medium tracking-wide uppercase opacity-90">QueueFlow</p>
          <p className="text-lg font-semibold">Sunrise Clinic — Main</p>
        </div>
        <div className="space-y-4 p-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-center">
            <p className="text-muted-foreground text-xs uppercase">Now serving</p>
            <p className="text-primary mt-1 text-3xl font-bold tabular-nums transition-all duration-500">
              {called ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground mb-2 text-xs font-medium uppercase">Waiting</p>
            <ul className="space-y-2">
              {MOCK_TICKETS.map((code, i) => (
                <li
                  key={code}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-all duration-500",
                    i === activeIndex && "border-sky-500/40 bg-sky-500/5 scale-[1.02]",
                  )}
                >
                  <span className="font-medium tabular-nums">{code}</span>
                  <span className="text-muted-foreground text-xs">
                    {i === 0 ? "Next" : `~${(i + 1) * 8} min`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
            Live updates
          </div>
        </div>
      </div>
    </div>
  );
}
