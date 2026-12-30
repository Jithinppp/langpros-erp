import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { categoryOptions } from "@/lib/categories";
import { AddModal } from "@/components/entity-modal";
import KitFields from "@/components/kit-fields";
import type { Category } from "@/lib/types";
import { PlusIcon } from "@/components/icons";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type KitRow = {
  id: string;
  code: string;
  name: string;
  category_id: string;
  categories: { name: string | null } | null;
};

type KitItemRow = {
  kit_id: string;
  assets: {
    asset_tag: string | null;
    name: string | null;
    models: { name: string | null } | null;
  } | null;
};

export default async function KitsPage() {
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();
  const [{ data: kits }, { data: items }, { data: categories }] =
    await Promise.all([
      fetchAllRows<KitRow>((from, to) =>
        supabase
          .from("kits")
          .select("id, code, name, category_id, categories(name)")
          .is("deleted_at", null)
          .order("name")
          .order("id")
          .range(from, to),
      ),
      fetchAllRows<KitItemRow>((from, to) =>
        supabase
          .from("kit_items")
          .select("kit_id, assets(asset_tag, name, models(name))")
          .order("kit_id")
          .order("asset_id")
          .range(from, to),
      ),
      fetchAllRows<Category>((from, to) =>
        supabase
          .from("categories")
          .select("*")
          .is("deleted_at", null)
          .order("sort_order")
          .order("name")
          .order("id")
          .range(from, to),
      ),
    ]);

  const counts = new Map<string, number>();
  const labelsByKit = new Map<string, string[]>();
  for (const item of items) {
    counts.set(item.kit_id, (counts.get(item.kit_id) ?? 0) + 1);
    const asset = item.assets;
    if (!asset) continue;
    const label =
      [asset.asset_tag, asset.name ?? asset.models?.name]
        .filter(Boolean)
        .join(" · ") || "Asset";
    const list = labelsByKit.get(item.kit_id) ?? [];
    list.push(label);
    labelsByKit.set(item.kit_id, list);
  }

  const catById = new Map((categories ?? []).map((row) => [row.id, row]));
  const categoryLabel = (id: string) => {
    const row = catById.get(id);
    if (!row) return "—";
    const parent = row.parent_id ? catById.get(row.parent_id) : null;
    return parent ? `${parent.name} · ${row.name}` : row.name;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title mt-1">Kits</h1>
          <p className="muted mt-1">
            {kits.length} {kits.length === 1 ? "kit" : "kits"} · reusable
            containers of serialized assets
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={areaLink("/inv/kits/archived")} className="btn-ghost">
            Archived
          </Link>
          <AddModal
            title="New kit"
            trigger={
              <span className="btn-primary">
                <PlusIcon /> New kit
              </span>
            }
          >
            <KitFields categories={categoryOptions(categories ?? [])} />
          </AddModal>
        </div>
      </div>

      {kits.length === 0 ? (
        <div className="card">
          <p className="muted">
            No kits yet. Create one with a category and name, then add the
            serialized assets that belong inside it.
          </p>
        </div>
      ) : (
        <section className="card">
          <Table className="w-full min-w-[560px] text-sm">
            <TableHeader>
              <TableRow className="text-left">
                <TableHead className="th">Kit</TableHead>
                <TableHead className="th">Category</TableHead>
                <TableHead className="th">Assets</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {kits.map((kit) => (
                <TableRow key={kit.id} className="relative">
                  <TableCell className="td font-medium text-ink">
                    <Link
                      href={areaLink(`/inv/kits/${kit.id}`)}
                      aria-label={`Open ${kit.name}`}
                      className="row-link"
                    />
                    <span className="block truncate">{kit.name}</span>
                    <span className="mt-0.5 block font-mono text-xs text-muted">
                      {kit.code}
                    </span>
                  </TableCell>
                  <TableCell className="td text-muted">
                    {categoryLabel(kit.category_id)}
                  </TableCell>
                  <TableCell className="td whitespace-normal text-muted">
                    <span className="block">
                      {counts.get(kit.id) ?? 0}{" "}
                      {(counts.get(kit.id) ?? 0) === 1 ? "asset" : "assets"}
                    </span>
                    {(labelsByKit.get(kit.id)?.length ?? 0) > 0 && (
                      <span className="mt-0.5 block text-xs">
                        {(() => {
                          const labels = labelsByKit.get(kit.id) ?? [];
                          const shown = labels.slice(0, 3);
                          return `${shown.join(", ")}${labels.length > shown.length ? ` +${labels.length - shown.length}` : ""}`;
                        })()}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
