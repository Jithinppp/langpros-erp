import type { Category } from "@/lib/types";

export type CategoryOption = { id: string; name: string; path: string };

// Flat list of categories with their full path ("Audio / Microphones"),
// for pickers and filters. Guards against cycles with `seen`.
export function categoryOptions(
  categories: Pick<Category, "id" | "parent_id" | "name">[],
): CategoryOption[] {
  const byParent = new Map<
    string | null,
    Pick<Category, "id" | "parent_id" | "name">[]
  >();
  for (const cat of categories) {
    const list = byParent.get(cat.parent_id) ?? [];
    list.push(cat);
    byParent.set(cat.parent_id, list);
  }

  const out: CategoryOption[] = [];
  const seen = new Set<string>();
  const walk = (parent: string | null, prefix: string) => {
    for (const cat of byParent.get(parent) ?? []) {
      if (seen.has(cat.id)) continue;
      seen.add(cat.id);
      const path = prefix ? `${prefix} / ${cat.name}` : cat.name;
      out.push({ id: cat.id, name: cat.name, path });
      walk(cat.id, path);
    }
  };
  walk(null, "");

  return out.sort((a, b) => a.path.localeCompare(b.path));
}

// The category itself plus every category below it, so filtering by a parent
// category still shows the models filed under its children.
export function categoryScope(
  categories: Pick<Category, "id" | "parent_id">[],
  rootId: string,
): string[] {
  const byId = new Set(categories.map((c) => c.id));
  if (!byId.has(rootId)) return [];

  const childrenOf = new Map<string, string[]>();
  for (const cat of categories) {
    if (!cat.parent_id) continue;
    const list = childrenOf.get(cat.parent_id) ?? [];
    list.push(cat.id);
    childrenOf.set(cat.parent_id, list);
  }

  const scope: string[] = [];
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    scope.push(id);
    for (const child of childrenOf.get(id) ?? []) walk(child);
  };
  walk(rootId);
  return scope;
}
