import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { AddModal } from "@/components/entity-modal";
import SubrentFields from "@/components/subrent-fields";
import SubrentList, { type SubrentRow } from "@/components/subrent-list";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { PlusIcon } from "@/components/icons";

// Shared by /inv/subrent and /pm/subrent. INV can also archive entries; PMs
// can read, add and edit (the RLS policies allow no PM delete).
export default async function SubrentPage({
  canDelete,
  sectionLabel = "Inventory",
}: {
  canDelete: boolean;
  sectionLabel?: string;
}) {
  const supabase = await createServerClient();
  const area = await areaBase();
  const [{ data: categories }, { data: suppliers }, { data: rows }] =
    await Promise.all([
      supabase.from("categories").select("id, parent_id, name, sort_order").order("sort_order").order("name"),
      supabase
        .from("suppliers")
        .select("id, name")
        .is("deleted_at", null)
        .order("name"),
      supabase
        .from("subrent_inventory")
        .select("*, models(name, make, category_id), suppliers(name)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);

  const catById = new Map((categories ?? []).map((row) => [row.id, row]));
  const catLabel = (id: string | null) => {
    if (!id) return "—";
    const row = catById.get(id);
    if (!row) return "—";
    const parent = row.parent_id ? catById.get(row.parent_id) : null;
    return parent ? `${parent.name} · ${row.name}` : row.name;
  };

  const items = (rows ?? []) as unknown as SubrentRow[];
  const categoryOptions = (categories ?? []).map((category) => ({
    id: category.id,
    path: catLabel(category.id),
  }));
  const supplierOptions = (suppliers ?? []) as { id: string; name: string }[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">{sectionLabel}</p>
        <h1 className="page-title mt-1">Sub-rented gear</h1>
        <p className="muted mt-1">
          {items.length} {items.length === 1 ? "item" : "items"} rented in from
          suppliers/vendors. Add it from the catalog, then assign it to projects
          from the project gear list.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        {canDelete ? (
          <Link href={areaHref("/inv/subrent/archived", area)} className="btn-ghost">
            Archived
          </Link>
        ) : (
          <span />
        )}
        <AddModal
          title="Add sub-rented item"
          trigger={
            <span className="btn-primary">
              <PlusIcon />
              Add item
            </span>
          }
        >
          <SubrentFields
            categories={categoryOptions}
            suppliers={supplierOptions}
          />
        </AddModal>
      </div>

      {items.length === 0 ? (
        <div className="card">
          <p className="muted">No sub-rented items yet.</p>
        </div>
      ) : (
        <section className="card">
          <SubrentList
            items={items}
            categoryOptions={categoryOptions}
            supplierOptions={supplierOptions}
            canDelete={canDelete}
          />
        </section>
      )}
    </div>
  );
}
