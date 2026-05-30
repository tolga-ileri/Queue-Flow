"use client";

import {
  Ban,
  CheckCircle2,
  Pause,
  PhoneCall,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type QueueControlsProps = {
  hasWaiting: boolean;
  hasActive: boolean;
  sessionPaused: boolean;
  isPending: boolean;
  onCallNext: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onPause: () => void;
  onResume: () => void;
};

export function QueueControls({
  hasWaiting,
  hasActive,
  sessionPaused,
  isPending,
  onCallNext,
  onComplete,
  onCancel,
  onPause,
  onResume,
}: QueueControlsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Queue controls</CardTitle>
        <CardDescription>Manage the live session</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-2">
        <Button
          size="lg"
          onClick={onCallNext}
          disabled={!hasWaiting || hasActive || sessionPaused || isPending}
          className="sm:col-span-2"
          title={hasActive ? "Complete the current ticket first" : undefined}
        >
          <PhoneCall className="size-4" />
          Call next
        </Button>
        <Button
          variant="secondary"
          onClick={onComplete}
          disabled={!hasActive || isPending}
        >
          <CheckCircle2 className="size-4" />
          Complete current
        </Button>
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={!hasActive || isPending}
        >
          <Ban className="size-4" />
          Cancel ticket
        </Button>
        {sessionPaused ? (
          <Button variant="default" onClick={onResume} disabled={isPending} className="sm:col-span-2">
            <Play className="size-4" />
            Resume queue
          </Button>
        ) : (
          <Button variant="outline" onClick={onPause} disabled={isPending} className="sm:col-span-2">
            <Pause className="size-4" />
            Pause queue
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
