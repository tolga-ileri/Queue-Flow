"use client";

import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDemoSimulation } from "@/features/demo/hooks/use-demo-simulation";

type DemoModePanelProps = {
  queueId: string;
  branchId: string;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
};

export function DemoModePanel({
  queueId,
  branchId,
  enabled,
  onEnabledChange,
}: DemoModePanelProps) {
  const { joinCount, triggerOnce } = useDemoSimulation({
    queueId,
    branchId,
    enabled,
  });

  return (
    <Card className="border-sky-500/30 bg-sky-500/5">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-sky-600 dark:text-sky-400" />
            <CardTitle className="text-base">Demo mode</CardTitle>
            {enabled ? (
              <Badge className="bg-sky-600 hover:bg-sky-600">Live simulation</Badge>
            ) : null}
          </div>
          <Button
            size="sm"
            variant={enabled ? "default" : "outline"}
            className={enabled ? "bg-sky-600 hover:bg-sky-700" : undefined}
            onClick={() => onEnabledChange(!enabled)}
          >
            {enabled ? "Stop simulation" : "Start simulation"}
          </Button>
        </div>
        <CardDescription>
          Auto-generates demo customers every ~12s for jury presentations. Uses real tickets
          and Socket.io updates.
        </CardDescription>
      </CardHeader>
      {enabled ? (
        <CardContent className="flex flex-wrap items-center gap-3 pt-0 text-sm">
          <span className="text-muted-foreground tabular-nums">{joinCount} demo joins this session</span>
          <Button size="sm" variant="secondary" onClick={() => void triggerOnce()}>
            Add customer now
          </Button>
        </CardContent>
      ) : null}
    </Card>
  );
}
