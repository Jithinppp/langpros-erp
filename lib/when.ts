// Datetimes come back from Postgres as "2026-11-28T14:00:00"; show the
// local reading without seconds.
export function formatWhen(value: string | null): string | null {
  return value ? value.slice(0, 16).replace("T", " ") : null;
}
