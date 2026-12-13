// A project may never book more of a sub-rented item than was rented in,
// counting every line already on the project.
export function subrentLimitError(
  quantity: number,
  available: number,
): string | null {
  if (quantity <= available) return null;
  if (available <= 0) {
    return "All of this sub-rented item is already on the project.";
  }
  return `Only ${available} of this sub-rented item ${
    available === 1 ? "is" : "are"
  } left to add.`;
}
