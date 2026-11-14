import type { Frequency } from "@/lib/types";

// Formats a Date as YYYY-MM-DD from its local components. Using toISOString()
// here would shift the day on servers not in UTC.
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Adds n months, clamping the day to the last day of the target month
// (Jan 31 + 1 month -> Feb 28/29, not Mar 3).
function addMonths(date: Date, n: number): Date {
  const d = date.getDate();
  const y = date.getFullYear();
  const m = date.getMonth() + n;
  const lastDay = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d, lastDay));
}

export function nextDueDate(
  date: Date,
  frequency: Frequency,
  interval: number,
): Date {
  const n = Math.max(1, interval);
  switch (frequency) {
    case "daily":
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
    case "weekly":
      return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + n * 7,
      );
    case "monthly":
      return addMonths(date, n);
    case "quarterly":
      return addMonths(date, n * 3);
    case "yearly":
      return addMonths(date, n * 12);
  }
}
