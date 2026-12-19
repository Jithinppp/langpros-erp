import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import StatusBadge from "@/components/status-badge";
import type { AssetStatus } from "@/lib/types";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type KitRow = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  status: AssetStatus;
};

export default async function KitsPage() {
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();
  const [{ data: kits }, { data: children }] = await Promise.all([
    fetchAllRows<KitRow>((from, to) =>
      supabase
        .from("assets")
        .select("id, asset_tag, name, status")
        .eq("kind", "kit")
        .order("asset_tag")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{ parent_kit_id: string | null }>((from, to) =>
      supabase
        .from("assets")
        .select("parent_kit_id")
        .not("parent_kit_id", "is", null)
        .order("id")
        .range(from, to),
    ),
  ]);

  const kitCounts = new Map<string, number>();
  for (const child of children) {
    if (!child.parent_kit_id) continue;
    kitCounts.set(
      child.parent_kit_id,
      (kitCounts.get(child.parent_kit_id) ?? 0) + 1,
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Kits</h1>
        <p className="muted mt-1">
          {kits.length} {kits.length === 1 ? "kit" : "kits"}
        </p>
      </div>

      <div className="flex justify-end">
        <Link href={areaLink("/inv/assets/new?kind=kit")} className="btn-primary">
          New kit
        </Link>
      </div>

      <section className="card-flush">
        <div className="overflow-x-auto">
          <Table className="w-full min-w-[560px] text-sm">
            <TableHeader className="border-b border-line">
              <TableRow>
                <TableHead className="th">Tag</TableHead>
                <TableHead className="th">Name</TableHead>
                <TableHead className="th">Status</TableHead>
                <TableHead className="th">Contents</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {kits.map((kit) => (
                <TableRow key={kit.id} className="relative transition-colors hover:bg-row-hover">
                  <TableCell className="td font-mono text-xs text-muted">
                    <Link
                      href={areaLink(`/inv/assets/${kit.id}`)}
                      aria-label={`Open ${kit.name ?? kit.asset_tag ?? "kit"}`}
                      className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset focus-visible:outline-none"
                    />
                    {kit.asset_tag ?? "—"}
                  </TableCell>
                  <TableCell className="td font-medium text-ink">
                    {kit.name ?? "—"}
                  </TableCell>
                  <TableCell className="td">
                    <StatusBadge status={kit.status} />
                  </TableCell>
                  <TableCell className="td">
                    {kitCounts.get(kit.id) ?? 0} items
                  </TableCell>
                </TableRow>
              ))}
              {kits.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-ink">No kits yet</p>
                    <p className="muted mt-1">
                      Create one from{" "}
                      <Link href={areaLink("/inv/assets/new")} className="text-brand">
                        Assets
                      </Link>{" "}
                      with kind “kit”.
                    </p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
