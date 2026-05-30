export type AnalyticsDateRangeInput =
  | { days: number }
  | { from: string; to: string };

export type ResolvedDateRange = {
  from: Date;
  to: Date;
  days: number;
  label: string;
};

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function resolveDateRange(input: AnalyticsDateRangeInput): ResolvedDateRange {
  if ("days" in input) {
    const days = Math.min(Math.max(input.days, 1), 90);
    const to = endOfDay(new Date());
    const from = startOfDay(new Date());
    from.setDate(from.getDate() - (days - 1));
    return { from, to, days, label: `Last ${days} days` };
  }

  const from = startOfDay(new Date(input.from));
  const to = endOfDay(new Date(input.to));
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    return resolveDateRange({ days: 7 });
  }

  const days =
    Math.floor((to.getTime() - from.getTime()) / 86_400_000) + 1;

  return {
    from,
    to,
    days,
    label: `${formatDateKey(from)} – ${formatDateKey(to)}`,
  };
}

/** Calendar date key in local timezone (YYYY-MM-DD). */
export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** @deprecated Use formatDateKey — kept for tests referencing UTC keys */
export function formatDateKeyUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

export function ratePercent(numerator: number, denominator: number): number | null {
  if (denominator === 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function minutesBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / 60_000;
}

export function buildDateKeys(from: Date, to: Date): string[] {
  const keys: string[] = [];
  const cursor = startOfDay(from);
  const end = startOfDay(to);

  while (cursor <= end) {
    keys.push(formatDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return keys;
}

export function hourLabel(hour: number): string {
  const h = hour % 12 || 12;
  const suffix = hour < 12 ? "AM" : "PM";
  return `${h}${suffix}`;
}
