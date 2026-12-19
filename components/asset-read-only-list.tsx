import EmptyState from "@/components/empty-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { exactLike } from "@/lib/validate";
import StatusBadge from "@/components/status-badge";
import SearchBox from "@/components/search-box";
import type { Asset, AssetKind } from "@/lib/types";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type AssetRow = Asset & {
  models: { name: string | null } | null;
  locations: { name: string | null } | null;
  parent: { name: string | null; asset_tag: string | null } | null;
};

type KitChild = Pick<Asset, "id" | "parent_kit_id" | "asset_tag" | "name" | "kind">;

const SELECT =
  "*, models(name), locations(name), parent:assets!parent_kit_id(name, asset_tag)";

function contentsLabel(kids: KitChild[]): string {
  if (kids.length === 0) return "Empty kit";
  const names = kids.slice(0, 3).map((kid) => kid.name ?? kid.asset_tag ?? "Item");
  return `${names.join(", ")}${kids.length > 3 ? ` +${kids.length - 3}` : ""}`;
}

const KINDS: { value: AssetKind | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
  { value: "kit", label: "Kits" },
];

// The warehouse, read-only: PM and TECH recognize gear, never manage it.
export default async function AssetReadOnlyList({
  basePath,
  sectionLabel,
  kind,
  q,
}: {
  /** Where this copy of the list lives, e.g. /pm/assets or /tech/assets. */
  basePath: string;
  sectionLabel: string;
  kind?: string;
  q?: string;
}) {
  const supabase = await createServerClient();

  let query = supabase
    .from("assets")
    .select(SELECT)
    .order("created_at", { ascending: false });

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
  } else {
    query = query.is("parent_kit_id", null);
  }

  const { data } = await query;
  const rows = (data as unknown as AssetRow[]) ?? [];

  const kitIds = rows.filter((row) => row.kind === "kit").map((row) => row.id);
  const children =
    kitIds.length > 0
      ? (((await supabase
          .from("assets")
          .select("id, parent_kit_id, asset_tag, name, kind")
          .in("parent_kit_id", kitIds)
          .order("asset_tag")).data ?? []) as KitChild[])
      : [];

  const contents = new Map<string, KitChild[]>();
  for (const child of children) {
    if (!child.parent_kit_id) continue;
    const list = contents.get(child.parent_kit_id) ?? [];
    list.push(child);
    contents.set(child.parent_kit_id, list);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">{sectionLabel}</p>
        <h1 className="page-title mt-1">Assets</h1>
        <p className="muted mt-1">
          {rows.length} {rows.length === 1 ? "item" : "items"}
          {q ? ` matching “${q}”` : ""} · read-only
        </p>
      </div>

      <section className="card-flush">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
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
            <Table className="w-full min-w-[760px] text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="th">Tag</TableHead>
                  <TableHead className="th">Name</TableHead>
                  <TableHead className="th">Kind</TableHead>
                  <TableHead className="th">Serial / Qty</TableHead>
                  <TableHead className="th">Location</TableHead>
                  <TableHead className="th">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="row-divide">
                {rows.map((asset) => (
                  <TableRow
                    key={asset.id}
                    className="relative transition-colors hover:bg-row-hover"
                  >
                    <TableCell className="td font-mono text-xs text-muted">
                      <Link
                        href={`${basePath}/${asset.id}`}
                        aria-label={`Open ${asset.name ?? asset.asset_tag ?? "asset"}`}
                        className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset"
                      />
                      {asset.asset_tag ?? "—"}
                    </TableCell>
                    <TableCell className="td font-medium text-ink">
                      {asset.name ?? "—"}
                      {asset.kind === "kit" && (
                        <span className="mt-0.5 block max-w-[34ch] truncate text-[11px] font-normal text-muted">
                          {contentsLabel(contents.get(asset.id) ?? [])}
                        </span>
                      )}
                      {asset.parent && (
                        <span className="mt-0.5 block text-[11px] font-normal text-muted">
                          In {asset.parent.name ?? asset.parent.asset_tag}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="td capitalize">{asset.kind}</TableCell>
                    <TableCell className="td font-mono text-xs text-muted">
                      {asset.kind === "bulk"
                        ? `${asset.quantity ?? "—"} units`
                        : (asset.serial_number ?? "—")}
                    </TableCell>
                    <TableCell className="td text-muted">
                      {asset.locations?.name ?? "—"}
                    </TableCell>
                    <TableCell className="td">
                      <StatusBadge status={asset.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
