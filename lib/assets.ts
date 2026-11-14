// Pure asset helpers (no DB / side effects) — unit-tested in assets.test.ts.

export function generateAssetTag(code: string, n: number): string {
  return `${code.trim().toUpperCase()}-${String(n).padStart(5, "0")}`;
}

export type CategoryNode = {
  id: string;
  parent_id: string | null;
  code: string | null;
};

// Walks a category up to its root, returning the highest ancestor's code
// (falling back to the nearest coded ancestor if the root itself is uncoded).
export function rootCategoryCode(
  nodes: CategoryNode[],
  categoryId: string,
): string | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let current = byId.get(categoryId);
  let lastCoded: string | null = null;
  const seen = new Set<string>();

  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    if (current.code) lastCoded = current.code;
    if (!current.parent_id) break;
    current = byId.get(current.parent_id);
  }

  return lastCoded;
}
