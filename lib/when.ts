import { TIMEZONE } from "./locale";

// Datetimes come back from Postgres as "2026-11-28T14:00:00"; show the
// local reading without seconds.
export function formatWhen(value: string | null): string | null {
  return value ? value.slice(0, 16).replace("T", " ") : null;
}

// The company runs on its own timezone; servers usually run UTC. Every
// "today / overdue / due soon" question must ask the company's zone, not the
// server's. Set NEXT_PUBLIC_TIMEZONE per deployment.

/** The company's current day as YYYY-MM-DD. */
export function companyDay(date: Date = new Date()): string {
  // en-CA is the locale that formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** The company's day `days` from now — for due-soon horizons. */
export function companyDayPlus(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return companyDay(date);
}

/** The company's current local time as YYYY-MM-DDTHH:mm. */
export function companyNow(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
