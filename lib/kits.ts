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

// The whole kit family of an asset: itself, every ancestor kit, and every
// descendant however deep. A clash on any of them blocks the booking.
export function kitFamily(
  assetId: string,
  rows: { id: string; parent_kit_id: string | null }[],
): Set<string> {
  const parentOf = new Map(rows.map((row) => [row.id, row.parent_kit_id]));
  const childrenOf = new Map<string, string[]>();
  for (const row of rows) {
    if (!row.parent_kit_id) continue;
    const list = childrenOf.get(row.parent_kit_id) ?? [];
    list.push(row.id);
    childrenOf.set(row.parent_kit_id, list);
  }

  const ids = new Set<string>([assetId]);
  for (
    let parent = parentOf.get(assetId) ?? null;
    parent && !ids.has(parent);
    parent = parentOf.get(parent) ?? null
  ) {
    ids.add(parent);
  }

  const pending = [assetId];
  while (pending.length > 0) {
    for (const child of childrenOf.get(pending.pop()!) ?? []) {
      if (ids.has(child)) continue;
      ids.add(child);
      pending.push(child);
    }
  }
  return ids;
}
