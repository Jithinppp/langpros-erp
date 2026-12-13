// A project may never book more of a sub-rented item than was rented in.
export function subrentLimitError(
  quantity: number,
  available: number,
): string | null {
  if (quantity <= available) return null;
  return `Only ${available} of this sub-rented item ${
    available === 1 ? "was" : "were"
  } rented in.`;
}
