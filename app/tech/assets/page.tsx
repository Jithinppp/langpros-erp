import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import type { Asset, AssetKind } from "@/lib/types";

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

// The warehouse, read-only: the tech recognizes gear, never manages it.
export default async function TechAssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; q?: string }>;
}) {
  const { kind, q } = await searchParams;
  const supabase = await createServerClient();

  let query = supabase
    .from("assets")
    .select(SELECT)
    .order("created_at", { ascending: false });

  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";

  // A handheld scanner gun types the asset tag + Enter. An exact tag match
  // jumps straight to that asset instead of a search list.
  if (cleanQ) {
    const { data: hits } = await supabase
      .from("assets")
      .select("id, asset_tag")
      .ilike("asset_tag", cleanQ);
    const hit = (hits ?? [])[0];
    if (hit) redirect(`/tech/assets/${hit.id}`);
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
        <p className="section-label">Gear</p>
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
                href={`/tech/assets${option.value ? `?kind=${option.value}` : ""}`}
                className={
                  (kind ?? "") === option.value ? "pill-active" : "pill"
                }
              >
                {option.label}
              </Link>
            ))}
          </div>

          <form action="/tech/assets" className="relative w-full sm:w-64">
            {kind && <input type="hidden" name="kind" value={kind} />}
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search tag, name, serial"
              aria-label="Search assets"
              className="w-full rounded-xl border border-line bg-white py-2 pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </form>
        </div>

        {rows.length === 0 ? (
          <p className="muted px-6 pb-6">Nothing matches.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr>
                  <th className="th">Tag</th>
                  <th className="th">Name</th>
                  <th className="th">Kind</th>
                  <th className="th">Serial / Qty</th>
                  <th className="th">Location</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="row-divide">
                {rows.map((asset) => (
                  <tr
                    key={asset.id}
                    className="relative transition-colors hover:bg-soft/70"
                  >
                    <td className="td font-mono text-xs text-muted">
                      <Link
                        href={`/tech/assets/${asset.id}`}
                        aria-label={`Open ${asset.name ?? asset.asset_tag ?? "asset"}`}
                        className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset"
                      />
                      {asset.asset_tag ?? "—"}
                    </td>
                    <td className="td font-medium text-ink">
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
                    </td>
                    <td className="td capitalize">{asset.kind}</td>
                    <td className="td font-mono text-xs text-muted">
                      {asset.kind === "bulk"
                        ? `${asset.quantity ?? "—"} units`
                        : (asset.serial_number ?? "—")}
                    </td>
                    <td className="td text-muted">
                      {asset.locations?.name ?? "—"}
                    </td>
                    <td className="td">
                      <StatusBadge status={asset.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
