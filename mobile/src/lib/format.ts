const pad = (value: number) => String(value).padStart(2, "0");

// Displays dates as dd-MM-yyyy and times in 24-hour HH:mm, matching the web
// app. Naive wall-clock values are formatted from their own parts so they do
// not shift through timezone conversion; timestamps with an offset are shown
// in the company timezone.
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const naive = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (naive) {
    return `${naive[3]}-${naive[2]}-${naive[1]}`;
  }
  return formatTimestamp(value, false);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const naive = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(value);
  if (naive) {
    return `${naive[3]}-${naive[2]}-${naive[1]} ${naive[4]}:${naive[5]}`;
  }
  return formatTimestamp(value, true);
}

function formatTimestamp(value: string, withTime: boolean): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const timeZone = process.env.EXPO_PUBLIC_TIMEZONE || "Asia/Dubai";
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    const day = `${get("day")}-${get("month")}-${get("year")}`;
    return withTime ? `${day} ${get("hour")}:${get("minute")}` : day;
  } catch {
    const day = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
    return withTime
      ? `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`
      : day;
  }
}

export function formatWhen(value: string | null | undefined): string {
  if (!value) return "—";
  return value.includes("T") || value.includes(" ")
    ? formatDateTime(value)
    : formatDate(value);
}

export function companyDay(): string {
  const timeZone = process.env.EXPO_PUBLIC_TIMEZONE || "Asia/Dubai";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    const now = new Date();
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }
}
