// Project load-in → load-out windows, used for double-booking checks.
// Values are date or datetime strings; a missing side collapses to the other, and
// a project with no dates at all never blocks anything.

export function windowsOverlap(
  aIn: string | null,
  aOut: string | null,
  bIn: string | null,
  bOut: string | null,
): boolean {
  const aStart = aIn ?? aOut;
  const aEnd = aOut ?? aIn;
  const bStart = bIn ?? bOut;
  const bEnd = bOut ?? bIn;
  if (!aStart || !aEnd || !bStart || !bEnd) return false;
  // Touching windows (load-out day = another load-in day) still clash: the
  // gear is physically in two places on the same day.
  return aStart <= bEnd && bStart <= aEnd;
}
