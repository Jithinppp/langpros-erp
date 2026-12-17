import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { formatWhen } from "@/lib/when";
import ConfirmAction from "@/components/confirm-action";
import { TrashIcon } from "@/components/icons";
import { hardDeleteUnit } from "../actions";

type ArchivedUnit = {
  id: string;
  code: string;
  serial_number: string | null;
  deleted_at: string | null;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
  purchases: { invoice_no: string | null } | null;
};

// Numbered units removed from the live list. Soft delete hides them
// everywhere else; here they can be permanently removed once nobody needs
// the record.
export default async function ArchivedUnitsPage() {
  const supabase = await createServerClient();
  const area = await areaBase();
  const { data: rows, error } = await fetchAllRows<ArchivedUnit>(
    (from, to) =>
      supabase
        .from("numbered_units")
        .select(
          "id, code, serial_number, deleted_at, models(name, make), locations(name), purchases(invoice_no)",
        )
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .order("id")
        .range(from, to),
  );
  const loadError = error ? "Could not load archived units." : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Archived units</h1>
        <p className="muted mt-1">
          {rows.length} archived {rows.length === 1 ? "unit" : "units"}.
          Deleting one here removes the record for good.
        </p>
      </div>

      {loadError && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          {loadError}
        </p>
      )}

      {!loadError && rows.length === 0 ? (
        <p className="card muted">Nothing archived.</p>
      ) : (
        !loadError && (
          <section className="card-flush overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className="th">Code</th>
                  <th className="th">Model</th>
                  <th className="th">Serial</th>
                  <th className="th">Location</th>
                  <th className="th">Purchase</th>
                  <th className="th">Deleted</th>
                  <th className="th">
                    <span className="sr-only">Actions</span>
                  </th>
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
                    <td className="td">{unit.purchases?.invoice_no ?? "—"}</td>
                    <td className="td whitespace-nowrap text-muted">
                      {formatWhen(unit.deleted_at) ?? "—"}
                    </td>
                    <td className="td text-right whitespace-nowrap">
                      <ConfirmAction
                        action={hardDeleteUnit}
                        hidden={{ id: unit.id }}
                        trigger={
                          <>
                            <TrashIcon />
                            Delete permanently
                          </>
                        }
                        triggerClassName="btn-small text-negative hover:bg-negative-soft"
                        triggerLabel={`Permanently delete ${unit.code}`}
                        title={`Permanently delete ${unit.code}?`}
                        description="This removes the archived record for good, including its checkout history. It cannot be undone."
                        confirmLabel="Delete permanently"
                        toast="removed"
                        refreshHref={areaHref("/inv/devices/archived", area)}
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
