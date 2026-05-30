import { formatDistanceToNow } from "@/lib/format";
import type { ActivityItem } from "@/lib/services/dashboard-service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

type ActivityFeedProps = {
  items: ActivityItem[];
};

export function ActivityFeed({ items }: ActivityFeedProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent activity</CardTitle>
        <CardDescription>Live events across your workspace</CardDescription>
      </CardHeader>
      <CardContent className="space-y-0">
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">No recent activity yet.</p>
        ) : (
          items.map((item, i) => (
            <div key={item.id}>
              {i > 0 ? <Separator className="my-3" /> : null}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-muted-foreground truncate text-xs">
                    {[item.branchName, item.queueName].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                <time className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {formatDistanceToNow(item.createdAt)}
                </time>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
