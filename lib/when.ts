import { DateTime } from "luxon";
import { TIMEZONE } from "./locale";

// Every displayed date goes through here, so a deployment reads the same way
// for everyone: dd-MM-yyyy, plus HH:mm (24-hour) when the stored value has a time.
// Project datetimes are naive company wall-clock; real instants (created_at,
// checkouts) carry an offset and are converted to the company zone.
function companyTime(value: string | null): DateTime | null {
  if (!value) return null;
  const parsed = DateTime.fromISO(value, { zone: TIMEZONE });
  return parsed.isValid ? parsed : null;
}

export function formatWhen(value: string | null): string | null {
  if (!value) return null;
  const parsed = companyTime(value);
  if (!parsed) return null;
  return parsed.toFormat(value.includes("T") ? "dd-MM-yyyy HH:mm" : "dd-MM-yyyy");
}

/** A stored date or timestamp as dd-MM-yyyy, with no time. */
export function formatDate(value: string | null): string | null {
  return companyTime(value)?.toFormat("dd-MM-yyyy") ?? null;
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
