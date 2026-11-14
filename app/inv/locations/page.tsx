import { createServerClient } from "@/lib/supabase/server";
import {
  createLocation,
  updateLocation,
  deleteLocation,
} from "./actions";
import type { Location } from "@/lib/types";

type LocNode = Location & { children: LocNode[] };

function buildTree(locs: Location[]): LocNode[] {
  const byId = new Map<string, LocNode>();
  locs.forEach((l) => byId.set(l.id, { ...l, children: [] }));
  const roots: LocNode[] = [];
  byId.forEach((node) => {
    if (node.parent_id && byId.has(node.parent_id)) {
      byId.get(node.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

function LocTree({
  nodes,
  depth = 0,
}: {
  nodes: LocNode[];
  depth?: number;
}) {
  return (
    <ul className={depth > 0 ? "ml-4 border-l border-slate-200 pl-2" : ""}>
      {nodes.map((n) => (
        <li key={n.id} className="py-0.5">
          <div className="flex items-center gap-2 text-sm">
            <span className="flex-1 px-1.5 py-1 text-slate-700">{n.name}</span>
            <a
              href={`/inv/locations?edit=${n.id}&parent=${n.parent_id ?? ""}`}
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              rename
            </a>
            <a
              href={`/inv/locations?parent=${n.id}`}
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              +child
            </a>
            <form action={deleteLocation}>
              <input type="hidden" name="id" value={n.id} />
              <button className="text-xs text-red-400 hover:text-red-600">
                del
              </button>
            </form>
          </div>
          {n.children.length > 0 && <LocTree nodes={n.children} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

export default async function LocationsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; parent?: string; error?: string }>;
}) {
  const { edit, parent, error } = await searchParams;
  const supabase = await createServerClient();

  const { data: locations } = await supabase
    .from("locations")
    .select("*")
    .order("name");
  const tree = buildTree(locations ?? []);

  let editing: Location | null = null;
  if (edit) {
    const { data } = await supabase
      .from("locations")
      .select("*")
      .eq("id", edit)
      .single();
    editing = data ?? null;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Locations
      </h1>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
        <LocTree nodes={tree} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
        <form
          action={editing ? updateLocation : createLocation}
          className="space-y-2"
        >
          <p className="text-xs font-medium text-slate-500">
            {editing
              ? "Rename location"
              : parent
                ? "Add child location"
                : "New location"}
          </p>
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <input
            name="name"
            placeholder="Name (e.g. Rack 1)"
            required
            defaultValue={editing?.name ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
          />
          <select
            name="parent_id"
            defaultValue={editing?.parent_id ?? parent ?? ""}
            disabled={!!editing}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <option value="">— top level —</option>
            {locations?.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <button className="rounded-xl bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark">
            {editing ? "Save" : "Add"}
          </button>
        </form>
      </div>
    </div>
  );
}
