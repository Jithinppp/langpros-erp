export type DateInputType = "date" | "datetime-local";

// Form date fields store plain wall-clock values: YYYY-MM-DD or
// YYYY-MM-DDTHH:mm. Parse and format in local components so the value never
// shifts a day through UTC.
export function parseDateInput(
  value: string | null | undefined,
  type: DateInputType,
): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(
    value.trim(),
  );
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = type === "datetime-local" && match[4] ? Number(match[4]) : 0;
  const minute = type === "datetime-local" && match[5] ? Number(match[5]) : 0;
  if (hour > 23 || minute > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatDateInput(date: Date, type: DateInputType): string {
  const pad = (part: number) => String(part).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return type === "date"
    ? day
    : `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
