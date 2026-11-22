// Calendar math for the universal month grid. Local-time Dates throughout;
// the calendar is rendered on the server in the user's own timezone.

// Monday-first weeks; days from other months are null.
export function monthGrid(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday = 0

  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const dayKey = (date: Date) =>
  date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

const parseKey = (value: string) => {
  // Values may be plain dates or full datetimes; the day is what matters.
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return y * 10000 + m * 100 + d;
};

// Does a load-in → load-out window cover this day? Same collapse rule as
// windowsOverlap in lib/schedule.ts.
export function coversDay(
  loadIn: string | null,
  loadOut: string | null,
  day: Date,
): boolean {
  const start = loadIn ?? loadOut;
  const end = loadOut ?? loadIn;
  if (!start || !end) return false;
  const key = dayKey(day);
  return parseKey(start) <= key && key <= parseKey(end);
}
