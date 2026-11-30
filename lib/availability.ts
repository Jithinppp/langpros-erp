// Availability math, kept pure so it can be tested without the database.

// What is left for the period. Broken/lost/retired stock never counts. When
// the period includes today, units that are out right now also cannot be
// booked — but they may already be in the claims, so take the larger of the
// two rather than subtracting both.
export function freeStock(
  total: number,
  unavailable: number,
  claimed: number,
  outNow: number,
  includesToday: boolean,
): number {
  return total - unavailable - Math.max(claimed, includesToday ? outNow : 0);
}
