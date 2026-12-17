import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { formatMoney } from "@/lib/locale";
import { formatWhen } from "@/lib/when";
import ArchivedTable from "@/components/archived-table";
import { hardDeleteAssets } from "../actions";

// Assets removed from the live inventory. Soft delete hides them everywhere
// else; here they can be permanently removed once nobody needs the record.
export default async function ArchivedAssetsPage() {
  const supabase = await createServerClient();
  const area = await areaBase();
  const { data, error } = await supabase.rpc("list_archived_assets");
  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Archived assets</h1>
        <p className="muted mt-1">
          {rows.length} archived {rows.length === 1 ? "asset" : "assets"}.
          Deleting one here removes the record for good.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          Could not load archived assets. Has migration 0044 been applied?
        </p>
      )}

      {!error && rows.length === 0 ? (
        <p className="card muted">Nothing archived.</p>
      ) : (
        !error && (
          <section className="card">
            <ArchivedTable
              columns={[
                "Tag",
                "Name",
                "Kind",
                "Category / Model",
                "Location",
                "Deleted",
                "Purchase cost",
              ]}
              noun="asset"
              deleteDescription="This removes the archived record for good, including its checkout history. It cannot be undone."
              bulkAction={hardDeleteAssets}
              refreshHref={areaHref("/inv/assets/archived", area)}
              rows={rows.map((asset) => ({
                id: asset.id,
                label: asset.name ?? asset.asset_tag ?? "asset",
                cells: [
                  {
                    content: asset.asset_tag ?? "—",
                    className: "font-mono text-xs text-muted",
                  },
                  {
                    content: (
                      <>
                        {asset.name ?? "—"}
                        {asset.serial_number && (
                          <span className="mt-0.5 block font-mono text-[11px] font-normal text-muted">
                            {asset.serial_number}
                          </span>
                        )}
                      </>
                    ),
                    className: "font-medium text-ink",
                  },
                  { content: asset.kind, className: "capitalize" },
                  {
                    content:
                      [asset.category_name, asset.model_name]
                        .filter(Boolean)
                        .join(" / ") || "—",
                  },
                  { content: asset.location_name ?? "—" },
                  {
                    content: formatWhen(asset.deleted_at) ?? "—",
                    className: "whitespace-nowrap text-muted",
                  },
                  {
                    content:
                      asset.purchase_cost != null
                        ? formatMoney(asset.purchase_cost)
                        : "—",
                  },
                ],
              }))}
            />
          </section>
        )
      )}
    </div>
  );
}
