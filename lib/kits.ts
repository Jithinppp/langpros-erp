// Kit cycle guard — pure, unit-tested in kits.test.ts.

// parentOf maps an asset id to its parent kit id (or null when standalone).
// Returns true when setting parentOf[childId] = parentId would create a cycle
// (i.e. childId is already an ancestor of parentId).
export function wouldCreateCycle(
  parentId: string,
  childId: string,
  parentOf: Map<string, string | null>,
): boolean {
  let current: string | null | undefined = parentId;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    if (current === childId) return true;
    current = parentOf.get(current);
  }
  return false;
}
