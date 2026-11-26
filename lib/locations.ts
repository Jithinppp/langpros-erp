import type { Location } from "./types";

type Node = Pick<Location, "id" | "name" | "parent_id">;

// The location filter speaks in whole subtrees: picking "Warehouse" means
// everything on its racks and shelves too. Labels carry the path so two
// "Shelf 2"s stay tellable apart.
export function locationFilter(locations: Node[]) {
  const byId = new Map(locations.map((loc) => [loc.id, loc]));
  const childrenOf = new Map<string, Node[]>();
  for (const loc of locations) {
    if (!loc.parent_id || !byId.has(loc.parent_id)) continue;
    const list = childrenOf.get(loc.parent_id) ?? [];
    list.push(loc);
    childrenOf.set(loc.parent_id, list);
  }

  const path = (loc: Node, seen = new Set<string>()): string => {
    const parent = loc.parent_id ? byId.get(loc.parent_id) : undefined;
    if (!parent || seen.has(loc.id)) return loc.name;
    seen.add(loc.id);
    return `${path(parent, seen)} › ${loc.name}`;
  };

  const ids = (id: string): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    const pending = [id];
    while (pending.length > 0) {
      const next = pending.pop()!;
      if (seen.has(next)) continue;
      seen.add(next);
      out.push(next);
      for (const child of childrenOf.get(next) ?? []) pending.push(child.id);
    }
    return out;
  };

  return {
    options: locations
      .map((loc) => ({ id: loc.id, label: path(loc) }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    ids,
  };
}
