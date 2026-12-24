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
  name: string;
  category_id: string;
  categories: { name: string | null } | null;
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
          .select("id, name, category_id, categories(name)")
          .order("name")
          .order("id")
          .range(from, to),
      ),
      fetchAllRows<{ kit_id: string }>((from, to) =>
        supabase
          .from("kit_items")
          .select("kit_id")
          .order("kit_id")
          .order("asset_id")
          .range(from, to),
      ),
      fetchAllRows<Category>((from, to) =>
        supabase
          .from("categories")
          .select("*")
          .order("sort_order")
          .order("name")
          .order("id")
          .range(from, to),
      ),
    ]);

  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.kit_id, (counts.get(item.kit_id) ?? 0) + 1);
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
                  </TableCell>
                  <TableCell className="td text-muted">
                    {categoryLabel(kit.category_id)}
                  </TableCell>
                  <TableCell className="td text-muted">
                    {counts.get(kit.id) ?? 0}{" "}
                    {(counts.get(kit.id) ?? 0) === 1 ? "asset" : "assets"}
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
