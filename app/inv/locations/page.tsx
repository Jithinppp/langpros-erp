import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createLocation, deleteLocation } from "./actions";
import type { Location } from "@/lib/types";
import ConfirmAction from "@/components/confirm-action";
import { AddModal } from "@/components/entity-modal";
import LocationNameForm from "@/components/location-name-form";
import SelectMenu from "@/components/select-menu";
import { TrashIcon, PencilIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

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

async function LocTree({
  nodes,
  depth = 0,
}: {
  nodes: LocNode[];
  depth?: number;
}) {
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  return (
    <ul className={depth > 0 ? "ml-3 border-l border-line pl-2" : "space-y-1"}>
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="flex items-center gap-1">
            <span className="flex flex-1 items-center rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-soft">
              {node.name}
            </span>
            <AddModal
              title={`Rename ${node.name}`}
              trigger={
                <span
                  className="icon-action"
                  title="Rename location"
                  aria-label={`Rename ${node.name}`}
                >
                  <PencilIcon />
                </span>
              }
            >
              <LocationNameForm id={node.id} name={node.name} />
            </AddModal>
            <a
              href={areaLink(`/inv/locations?parent=${node.id}`)}
              title="Add child location"
              className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:bg-soft hover:text-ink"
            >
              +
            </a>
            <ConfirmAction
              action={deleteLocation}
              hidden={{ id: node.id }}
              trigger={
                <TrashIcon />
              }
              triggerClassName="icon-action icon-action-danger"
              triggerLabel={`Archive ${node.name}`}
              title={`Archive ${node.name}?`}
              description="Archives this location and its sub-locations. Existing assets keep their location in history."
              confirmLabel="Archive location"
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
  searchParams: Promise<{ parent?: string }>;
}) {
  const { parent } = await searchParams;
  const supabase = await createServerClient();
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);

  const { data: locations } = await fetchAllRows<Location>((from, to) =>
    supabase
      .from("locations")
      .select("*")
      .is("deleted_at", null)
      .order("name")
      .order("id")
      .range(from, to),
  );
  const tree = buildTree(locations);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title mt-1">Locations</h1>
          <p className="muted mt-1">
            Warehouses, racks and cabins, nested however you store gear.
          </p>
        </div>
        <Link href={areaLink("/inv/locations/archived")} className="btn-ghost">
          Archived
        </Link>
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
              <Input
                name="name"
                placeholder="e.g. Rack 1"
                required
                maxLength={80}
                className="input"
              />
            </label>
            <div>
              <span className="label">Parent</span>
              <SelectMenu
                name="parent_id"
                ariaLabel="Parent"
                defaultValue={parent ?? ""}
                options={[
                  { value: "", label: "— top level —" },
                  ...(locations ?? []).map((location) => ({
                    value: location.id,
                    label: location.name,
                  })),
                ]}
              />
            </div>
            <div className="form-actions">
              <Button>Add location</Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
