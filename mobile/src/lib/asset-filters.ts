export type AssetFilters = {
  q: string;
  exact: boolean;
  kind: string;
  status: string;
  low: boolean;
  location: string;
  category: string;
  model: string;
};

export const EMPTY_ASSET_FILTERS: AssetFilters = {
  q: "",
  exact: false,
  kind: "",
  status: "",
  low: false,
  location: "",
  category: "",
  model: "",
};

// Whole-token search: "CCU" matches "Bosch CCU" and "CCU-2", not "CCU2".
export function matchesExact(text: string, query: string): boolean {
  const needle = query.trim();
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`,
    "iu",
  ).test(text);
}

export function isLowStock(asset: {
  kind: string;
  quantity?: number | null;
  min_stock?: number | null;
}): boolean {
  const min = asset.min_stock ?? 0;
  const quantity = asset.quantity ?? 0;
  return asset.kind === "bulk" && min > 0 && quantity <= min;
}

export function subtreeIds(
  nodes: { id: string; parentId: string | null }[],
  rootId: string,
): string[] {
  const children = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const list = children.get(node.parentId) ?? [];
    list.push(node.id);
    children.set(node.parentId, list);
  }
  const out: string[] = [];
  const seen = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    for (const child of children.get(id) ?? []) stack.push(child);
  }
  return out;
}
