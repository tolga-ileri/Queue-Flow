import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const formulas = [
  {
    label: "Average wait time",
    formula: "Time from ticket created until called (calledAt − createdAt)",
  },
  {
    label: "Service duration",
    formula: "Time from called/serving until completed (completedAt − calledAt)",
  },
  {
    label: "Completion rate",
    formula: "Completed tickets ÷ total tickets in the selected period",
  },
  {
    label: "No-show rate",
    formula: "No-show tickets ÷ total tickets in the selected period",
  },
  {
    label: "Abandonment rate",
    formula: "Cancelled, no-show, or skipped tickets ÷ total tickets",
  },
] as const;

export function AnalyticsMetricsGuide() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">How these metrics are calculated</CardTitle>
        <CardDescription>
          All figures come from queue ticket records in your workspace for the selected date range.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="space-y-3 text-sm">
          {formulas.map((item) => (
            <div key={item.label} className="grid gap-1 md:grid-cols-[180px_1fr]">
              <dt className="text-muted-foreground font-medium">{item.label}</dt>
              <dd className="min-w-0 break-words">{item.formula}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
