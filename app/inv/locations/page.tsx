import { createServerClient } from "@/lib/supabase/server";
import { createLocation, deleteLocation } from "./actions";
import type { Location } from "@/lib/types";
import ConfirmAction from "@/components/confirm-action";
import { AddModal } from "@/components/entity-modal";
import LocationNameForm from "@/components/location-name-form";

const PENCIL = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="h-3 w-3"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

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
      className={depth > 0 ? "ml-4 border-l border-line pl-3 space-y-1" : "space-y-1"}
    >
      {nodes.map((node) => (
        <li key={node.id} className="group">
          <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-soft">
            <span className="flex-1 min-w-0 truncate text-sm text-ink">
              {node.name}
            </span>
            <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100">
              <AddModal
                title={`Rename ${node.name}`}
                trigger={
                  <span
                    className="rounded-md p-1 text-muted transition-colors hover:bg-soft hover:text-ink"
                    title="Rename location"
                    aria-label={`Rename ${node.name}`}
                  >
                    {PENCIL}
                  </span>
                }
              >
                <LocationNameForm id={node.id} name={node.name} />
              </AddModal>
              <a
                href={`/inv/locations?parent=${node.id}`}
                className="rounded-md p-1 text-xs text-muted transition-colors hover:bg-soft hover:text-ink"
                title="Add child location"
                aria-label={`Add child under ${node.name}`}
              >
                +
              </a>
              <ConfirmAction
                action={deleteLocation}
                hidden={{ id: node.id }}
                trigger={
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-3 w-3"
                  >
                    <path d="M3 6h18" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <path d="M10 11v6" />
                    <path d="M14 11v6" />
                  </svg>
                }
                triggerClassName="rounded-md p-1 text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                triggerLabel={`Delete ${node.name}`}
                title={`Delete ${node.name}?`}
                description="Removes the location. Sub-locations and assets must be moved or deleted first."
              />
            </div>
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
  searchParams: Promise<{ parent?: string }>;
}) {
  const { parent } = await searchParams;
  const supabase = await createServerClient();

  const { data: locations } = await supabase
    .from("locations")
    .select("*")
    .order("name");
  const tree = buildTree(locations ?? []);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Locations</h1>
        <p className="muted mt-1">
          Warehouses, racks and cabins — nested however you store gear.
        </p>
      </div>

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
          <form action={createLocation} className="form-stack">
            <p className="section-label">
              {parent ? "Add child location" : "New location"}
            </p>
            <label>
              <span className="label">Name</span>
              <input
                name="name"
                placeholder="e.g. Rack 1"
                required
                maxLength={80}
                className="input"
              />
            </label>
            <label>
              <span className="label">Parent</span>
              <select
                name="parent_id"
                defaultValue={parent ?? ""}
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
              <button className="btn-primary">Add location</button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
