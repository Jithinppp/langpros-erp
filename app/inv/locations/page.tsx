import { createServerClient } from "@/lib/supabase/server";
import {
  createLocation,
  updateLocation,
  deleteLocation,
} from "./actions";
import type { Location } from "@/lib/types";
import ConfirmAction from "@/components/confirm-action";

type LocNode = Location & { children: LocNode[] };

function buildTree(locs: Location[]): LocNode[] {
  const byId = new Map<string, LocNode>();
  locs.forEach((loc) => byId.set(loc.id, { ...loc, children: [] }));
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
    <ul
      className={depth > 0 ? "ml-3 border-l border-line pl-2" : "space-y-1"}
    >
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="flex items-center gap-1">
            <span className="flex-1 rounded-lg px-3 py-2 text-sm text-ink">
              {node.name}
            </span>
            <a
              href={`/inv/locations?edit=${node.id}&parent=${node.parent_id ?? ""}`}
              className="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-soft hover:text-ink"
            >
              rename
            </a>
            <a
              href={`/inv/locations?parent=${node.id}`}
              className="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-soft hover:text-ink"
            >
              +child
            </a>
            <ConfirmAction
              action={deleteLocation}
              hidden={{ id: node.id }}
              trigger="✕"
              triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
              triggerLabel="Delete location"
              title={`Delete ${node.name}?`}
              description="Removes the location. Sub-locations and assets must be moved or deleted first."
            />
          </div>
          {node.children.length > 0 && (
            <LocTree nodes={node.children} depth={depth + 1} />
          )}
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
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Locations</h1>
        <p className="muted mt-1">
          Warehouses, racks and cabins — nested however you store gear.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="card">
          <h2 className="card-title mb-3">Storage tree</h2>
          {tree.length === 0 ? (
            <p className="muted py-4">No locations yet.</p>
          ) : (
            <LocTree nodes={tree} />
          )}
        </section>

        <section className="card">
          <form
            action={editing ? updateLocation : createLocation}
            className="form-stack"
          >
            <p className="section-label">
              {editing
                ? "Rename location"
                : parent
                  ? "Add child location"
                  : "New location"}
            </p>
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <label>
              <span className="label">Name</span>
              <input
                name="name"
                placeholder="e.g. Rack 1"
                required
                maxLength={80}
                defaultValue={editing?.name ?? ""}
                className="input"
              />
            </label>
            <label>
              <span className="label">Parent</span>
              <select
                name="parent_id"
                defaultValue={editing?.parent_id ?? parent ?? ""}
                disabled={!!editing}
                className="input select"
              >
                <option value="">— top level —</option>
                {locations?.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-actions">
              <button className="btn-primary">
                {editing ? "Save" : "Add location"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
