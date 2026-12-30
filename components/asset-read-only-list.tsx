import EmptyState from "@/components/empty-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { exactLike } from "@/lib/validate";
import AssetTableRows from "@/components/asset-table";
import SearchBox from "@/components/search-box";
import Pagination from "@/components/pagination";
import type { Asset, AssetKind } from "@/lib/types";
import { toAssetListItems, type AssetListNote, type AssetListRow } from "@/lib/asset-grouping";
import { Table, TableHeader, TableBody, TableRow, TableHead } from "@/components/ui/table";

type AssetRow = Asset & {
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

const SELECT = "*, models(name, make), locations(name)";

const KINDS: { value: AssetKind | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
];

// The warehouse, read-only: PM and TECH recognize gear, never manage it.
export default async function AssetReadOnlyList({
  basePath,
  kind,
  q,
  page,
}: {
  /** Where this copy of the list lives, e.g. /pm/assets or /tech/assets. */
  basePath: string;
  kind?: string;
  q?: string;
  page?: string;
}) {
  const supabase = await createServerClient();
  const PAGE = 50;
  const pageNumber = Math.max(1, Math.floor(Number(page)) || 1);

  let query = supabase
    .from("assets")
    .select(SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id");

  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  const exactTag = q?.trim() ?? "";

  // A handheld scanner gun types the asset tag + Enter. An exact tag match
  // jumps straight to that asset instead of a search list.
  if (exactTag) {
    const { data: hits } = await supabase
      .from("assets")
      .select("id, asset_tag")
      .ilike("asset_tag", exactLike(exactTag));
    const hit = (hits ?? [])[0];
    if (hit) redirect(`${basePath}/${hit.id}`);
  }

  if (kind) query = query.eq("kind", kind as AssetKind);
  if (cleanQ) {
    const { data: modelHits } = await supabase
      .from("models")
      .select("id")
      .is("deleted_at", null)
      .ilike("name", `%${cleanQ}%`);
    const modelIds = (modelHits ?? []).map((model) => model.id);

    query = query.or(
      [
        `name.ilike.%${cleanQ}%`,
        `asset_tag.ilike.%${cleanQ}%`,
        `serial_number.ilike.%${cleanQ}%`,
        ...(modelIds.length > 0
          ? [`model_id.in.(${modelIds.join(",")})`]
          : []),
      ].join(","),
    );
  }

  const { data, count } = await query.range(
    (pageNumber - 1) * PAGE,
    pageNumber * PAGE - 1,
  );
  const rows = (data as unknown as AssetRow[]) ?? [];
  const total = count ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const currentPage = Math.min(pageNumber, pages);

  const kitByAsset = new Map<string, string>();
  if (rows.length > 0) {
    const { data: memberships } = await supabase
      .from("kit_items")
      .select("asset_id, kits(name)")
      .in(
        "asset_id",
        rows.map((row) => row.id),
      );
    for (const row of (memberships ?? []) as unknown as {
      asset_id: string;
      kits: { name: string } | null;
    }[]) {
      if (row.kits) kitByAsset.set(row.asset_id, row.kits.name);
    }
  }

  const toRow = (asset: AssetRow): AssetListRow => {
    const notes: AssetListNote[] = [];
    const kitName = kitByAsset.get(asset.id);
    if (kitName) notes.push({ text: `In kit ${kitName}` });
    return {
      id: asset.id,
      tag: asset.asset_tag,
      name: asset.name,
      kind: asset.kind,
      serialOrQty:
        asset.kind === "bulk"
          ? `${asset.quantity ?? "—"} units`
          : (asset.serial_number ?? "—"),
      model: asset.models?.name ?? null,
      location: asset.locations?.name ?? null,
      status: asset.status,
      href: `${basePath}/${asset.id}`,
      notes,
    };
  };
  const items = toAssetListItems(rows, toRow);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Assets</h1>
        <p className="muted mt-1">
          {total} {total === 1 ? "item" : "items"}
          {q ? ` matching “${q}”` : ""} · read-only
        </p>
      </div>

      <section className="card">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((option) => (
              <Link
                key={option.value}
                href={`${basePath}${option.value ? `?kind=${option.value}` : ""}`}
                className={
                  (kind ?? "") === option.value ? "pill-active" : "pill"
                }
              >
                {option.label}
              </Link>
            ))}
          </div>

          <SearchBox
            action={basePath}
            placeholder="Search tag, name, serial"
            label="Search assets"
            defaultValue={q ?? ""}
            className="w-full sm:w-64"
          >
            {kind && <input type="hidden" name="kind" value={kind} />}
          </SearchBox>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="Nothing matches"
            hint="Try a different search or clear the filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[720px] text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="th">Name</TableHead>
                  <TableHead className="th w-36">Tag</TableHead>
                  <TableHead className="th">Kind</TableHead>
                  <TableHead className="th">Serial / Qty</TableHead>
                  <TableHead className="th">Location</TableHead>
                  <TableHead className="th">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="row-divide">
                <AssetTableRows items={items} />
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <Pagination
        page={currentPage}
        pages={pages}
        href={(target) => {
          const params = new URLSearchParams();
          if (kind) params.set("kind", kind);
          if (q) params.set("q", q);
          if (target > 1) params.set("page", String(target));
          return `${basePath}${params.size ? `?${params}` : ""}`;
        }}
      />
    </div>
  );
}
