import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { formatMoney } from "@/lib/locale";
import { formatWhen } from "@/lib/when";
import ConfirmAction from "@/components/confirm-action";
import { TrashIcon } from "@/components/icons";
import { hardDeleteAsset } from "../actions";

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
          <section className="card-flush overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className="th">Tag</th>
                  <th className="th">Name</th>
                  <th className="th">Kind</th>
                  <th className="th">Category / Model</th>
                  <th className="th">Location</th>
                  <th className="th">Deleted</th>
                  <th className="th">Purchase cost</th>
                  <th className="th">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="row-divide">
                {rows.map((asset) => (
                  <tr key={asset.id}>
                    <td className="td font-mono text-xs text-muted">
                      {asset.asset_tag ?? "—"}
                    </td>
                    <td className="td font-medium text-ink">
                      {asset.name ?? "—"}
                      {asset.serial_number && (
                        <span className="mt-0.5 block font-mono text-[11px] font-normal text-muted">
                          {asset.serial_number}
                        </span>
                      )}
                    </td>
                    <td className="td capitalize">{asset.kind}</td>
                    <td className="td">
                      {[asset.category_name, asset.model_name]
                        .filter(Boolean)
                        .join(" / ") || "—"}
                    </td>
                    <td className="td">{asset.location_name ?? "—"}</td>
                    <td className="td whitespace-nowrap text-muted">
                      {formatWhen(asset.deleted_at) ?? "—"}
                    </td>
                    <td className="td">
                      {asset.purchase_cost != null
                        ? formatMoney(asset.purchase_cost)
                        : "—"}
                    </td>
                    <td className="td text-right whitespace-nowrap">
                      <ConfirmAction
                        action={hardDeleteAsset}
                        hidden={{ id: asset.id }}
                        trigger={
                          <>
                            <TrashIcon />
                            Delete permanently
                          </>
                        }
                        triggerClassName="btn-small text-negative hover:bg-negative-soft"
                        triggerLabel={`Permanently delete ${asset.name ?? asset.asset_tag ?? "asset"}`}
                        title={`Permanently delete ${asset.name ?? asset.asset_tag ?? "this asset"}?`}
                        description="This removes the archived record for good, including its checkout history. It cannot be undone."
                        confirmLabel="Delete permanently"
                        toast="removed"
                        refreshHref={areaHref("/inv/assets/archived", area)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      )}
    </div>
  );
}
