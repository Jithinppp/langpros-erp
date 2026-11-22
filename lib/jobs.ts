// Job numbers read like the industry's date-stamped orders: JOB-YYYYMMDD-NNN.

export function formatJobNumber(day: string, n: number): string {
  return `JOB-${day.replace(/-/g, "")}-${String(n).padStart(3, "0")}`;
}
