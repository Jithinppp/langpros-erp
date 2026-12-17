import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { formatDate } from "@/lib/when";
import { formatMoney } from "@/lib/locale";
import StatusBadge from "@/components/status-badge";
import type { AssetStatus } from "@/lib/types";

type UnitRow = {
  id: string;
  code: string;
  serial_number: string | null;
  status: AssetStatus;
  deleted_at: string | null;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

// One invoice: the units it bought, whatever their models.
export default async function PurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerClient();

  const [{ data: purchase }, { data: unitData }] = await Promise.all([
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
  ]);

  if (!purchase) notFound();
  const rows = unitData;
  const meta = [
    purchase.suppliers?.name,
    formatDate(purchase.purchase_date),
    purchase.total_cost == null ? null : formatMoney(purchase.total_cost),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">
          {purchase.invoice_no ?? "Purchase"}
        </h1>
        <p className="muted mt-1">
          {rows.length} {rows.length === 1 ? "unit" : "units"}
          {meta ? ` · ${meta}` : ""}
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="card muted">No units recorded on this invoice yet.</p>
      ) : (
        <section className="card-flush overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className="th">Code</th>
                <th className="th">Model</th>
                <th className="th">Serial</th>
                <th className="th">Location</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {rows.map((unit) => (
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
    </div>
  );
}
