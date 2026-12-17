import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { formatDate } from "@/lib/when";
import { formatMoney } from "@/lib/locale";
import StatusBadge from "@/components/status-badge";
import type { AssetKind, AssetStatus } from "@/lib/types";

type UnitRow = {
  id: string;
  code: string;
  serial_number: string | null;
  status: AssetStatus;
  deleted_at: string | null;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

type AssetRow = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: AssetKind;
  serial_number: string | null;
  quantity: number;
  status: AssetStatus;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

// One invoice: the numbered units and assets bought on it, whatever their
// models.
export default async function PurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerClient();

  const [{ data: purchase }, { data: unitData }, { data: assetData }] =
    await Promise.all([
      supabase
        .from("purchases")
        .select("id, invoice_no, purchase_date, total_cost, suppliers(name)")
        .eq("id", id)
        .single(),
      fetchAllRows<UnitRow>((from, to) =>
        supabase
          .from("numbered_units")
          .select(
            "id, code, serial_number, status, deleted_at, models(name, make), locations(name)",
          )
          .eq("purchase_id", id)
          .order("code")
          .order("id")
          .range(from, to),
      ),
      fetchAllRows<AssetRow>((from, to) =>
        supabase
          .from("assets")
          .select(
            "id, asset_tag, name, kind, serial_number, quantity, status, models(name, make), locations(name)",
          )
          .eq("purchase_id", id)
          .order("asset_tag")
          .order("id")
          .range(from, to),
      ),
    ]);

  if (!purchase) notFound();
  const units = unitData;
  const assets = assetData;
  const countParts = [
    units.length > 0
      ? `${units.length} ${units.length === 1 ? "unit" : "units"}`
      : null,
    assets.length > 0
      ? `${assets.length} ${assets.length === 1 ? "asset" : "assets"}`
      : null,
  ].filter(Boolean);
  const meta = [
    purchase.suppliers?.name,
    formatDate(purchase.purchase_date),
    purchase.total_cost == null ? null : formatMoney(purchase.total_cost),
  ]
    .filter(Boolean)
    .join(" · ");
  const subtitle = [...countParts, meta].filter(Boolean).join(" · ");

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">
          {purchase.invoice_no ?? "Purchase"}
        </h1>
        {subtitle && <p className="muted mt-1">{subtitle}</p>}
      </div>

      {units.length === 0 && assets.length === 0 && (
        <p className="card muted">Nothing recorded on this invoice yet.</p>
      )}

      {units.length > 0 && (
        <section className="card-flush overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className="th">Unit code</th>
                <th className="th">Model</th>
                <th className="th">Serial</th>
                <th className="th">Location</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {units.map((unit) => (
                <tr key={unit.id}>
                  <td className="td font-mono text-xs text-muted">
                    {unit.code}
                  </td>
                  <td className="td font-medium text-ink">
                    {[unit.models?.make, unit.models?.name]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </td>
                  <td className="td font-mono text-xs text-muted">
                    {unit.serial_number ?? "—"}
                  </td>
                  <td className="td">{unit.locations?.name ?? "—"}</td>
                  <td className="td">
                    {unit.deleted_at ? (
                      <span className="text-muted">deleted</span>
                    ) : (
                      <StatusBadge status={unit.status} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {assets.length > 0 && (
        <section className="card-flush overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className="th">Asset tag</th>
                <th className="th">Name</th>
                <th className="th">Kind</th>
                <th className="th">Model</th>
                <th className="th">Location</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {assets.map((asset) => (
                <tr key={asset.id}>
                  <td className="td font-mono text-xs text-muted">
                    {asset.asset_tag ?? "—"}
                  </td>
                  <td className="td font-medium text-ink">
                    {asset.name ?? "—"}
                    {asset.kind === "bulk" ? (
                      <span className="mt-0.5 block text-[11px] font-normal text-muted">
                        {asset.quantity} units
                      </span>
                    ) : asset.serial_number ? (
                      <span className="mt-0.5 block font-mono text-[11px] font-normal text-muted">
                        {asset.serial_number}
                      </span>
                    ) : null}
                  </td>
                  <td className="td capitalize">{asset.kind}</td>
                  <td className="td">
                    {[asset.models?.make, asset.models?.name]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </td>
                  <td className="td">{asset.locations?.name ?? "—"}</td>
                  <td className="td">
                    <StatusBadge status={asset.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
