import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { purchaseLine } from "@/lib/purchases";
import { createDevices } from "../actions";
import SelectMenu from "@/components/select-menu";

type ModelOption = {
  id: string;
  name: string;
  make: string | null;
  categories: { id: string; name: string; code: string | null } | null;
};

export default async function NewDevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ purchase_id?: string }>;
}) {
  const { purchase_id: presetPurchaseId } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();

  const [
    { data: models },
    { data: locations },
    { data: suppliers },
    { data: recentPurchases },
  ] = await Promise.all([
      supabase
        .from("models")
        .select("id, name, make, categories(id, name, code)")
        .eq("is_numbered", true)
        .order("name"),
      supabase.from("locations").select("id, name").order("name"),
      supabase
        .from("suppliers")
        .select("id, name")
        .is("deleted_at", null)
        .order("name"),
      supabase
        .from("purchases")
        .select("id, invoice_no, purchase_date, suppliers(name)")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
  const purchases = (recentPurchases ?? []) as unknown as {
    id: string;
    invoice_no: string | null;
    purchase_date: string | null;
    suppliers: { name: string | null } | null;
  }[];

  const options = (models ?? []) as unknown as ModelOption[];

  // Group by category so a long catalog stays browsable.
  const groups = new Map<
    string,
    { name: string; code: string | null; models: ModelOption[] }
  >();
  for (const model of options) {
    const key = model.categories?.id ?? "none";
    const group = groups.get(key) ?? {
      name: model.categories?.name ?? "No category",
      code: model.categories?.code ?? null,
      models: [],
    };
    group.models.push(model);
    groups.set(key, group);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Add numbered units</h1>
        <p className="muted mt-1">
          Pick a catalog model and a quantity. Each unit gets its own code from
          the category code, e.g. REC-00001.
        </p>
      </div>

      {options.length === 0 ? (
        <div className="card space-y-3">
          <p className="muted">
            The catalog has no models yet. Add a category (e.g. Receivers, code
            REC) and a model (e.g. LBB4502/08, make Bosch) first.
          </p>
          <Link href={areaLink("/inv/catalog")} className="btn-ghost">
            Open Catalog
          </Link>
        </div>
      ) : (
        <form action={createDevices} className="card form-stack">
          <label>
            <span className="label">Model</span>
            <select name="model_id" required className="input select">
              <option value="">— pick a model —</option>
              {[...groups.entries()].map(([key, group]) => (
                <optgroup
                  key={key}
                  label={`${group.name}${group.code ? ` (${group.code})` : " — no code"}`}
                >
                  {group.models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {[model.make, model.name].filter(Boolean).join(" ")}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="label">Quantity</span>
              <input
                name="quantity"
                type="number"
                min={1}
                max={5000}
                defaultValue={1}
                placeholder="e.g. 1"
                required
                className="input"
              />
            </label>
            <label>
              <span className="label">Location</span>
              <select name="location_id" className="input select">
                <option value="">— none —</option>
                {(locations ?? []).map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            <span className="label">Serials (optional)</span>
            <textarea
              name="serials"
              rows={3}
              maxLength={50000}
              placeholder={"One serial per line — the first units get them in code order.\nMost batches leave this empty."}
              className="input"
            />
          </label>

          <label>
            <span className="label">Notes</span>
            <input
              name="notes"
              maxLength={500}
              placeholder="Optional — e.g. event stock"
              className="input"
            />
          </label>

          <fieldset className="rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-medium text-ink">
              Purchase (optional)
            </legend>
            <div className="space-y-4">
              {purchases.length > 0 && (
                <div>
                  <span className="label">Add to an invoice</span>
                  <SelectMenu
                    name="purchase_id"
                    ariaLabel="Add to an invoice"
                    defaultValue={presetPurchaseId ?? ""}
                    options={[
                      { value: "", label: "— none —" },
                      ...purchases.map((purchase) => ({
                        value: purchase.id,
                        label: purchaseLine({
                          invoice_no: purchase.invoice_no,
                          supplier_name: purchase.suppliers?.name ?? null,
                          purchase_date: purchase.purchase_date,
                        }),
                      })),
                    ]}
                  />
                </div>
              )}
              <div className="form-grid">
                <div>
                  <span className="label">Supplier / vendor</span>
                  <SelectMenu
                    name="purchase_supplier_id"
                    ariaLabel="Supplier / vendor"
                    defaultValue=""
                    options={[
                      { value: "", label: "— none —" },
                      ...(suppliers ?? []).map((supplier) => ({
                        value: supplier.id,
                        label: supplier.name,
                      })),
                    ]}
                  />
                </div>
                <label>
                  <span className="label">Or new supplier / vendor</span>
                  <input
                    name="purchase_supplier_new"
                    maxLength={120}
                    placeholder="Type a name to add it"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Invoice no</span>
                  <input
                    name="purchase_invoice"
                    maxLength={60}
                    placeholder="e.g. INV-2026-041"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Purchase date</span>
                  <input
                    name="purchase_date"
                    type="date"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Total cost</span>
                  <input
                    name="purchase_total"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="e.g. 12400.00"
                    className="input"
                  />
                </label>
              </div>
              <p className="muted text-[13px]">
                Pick an invoice, or fill the fields to record a new one. Leave
                both blank to skip. A new supplier name is added to Suppliers.
              </p>
            </div>
          </fieldset>

          <p className="muted text-[13px]">
            The category needs a code in Catalog. Codes are never reused, so a
            failed batch leaves a gap rather than a duplicate.
          </p>

          <div className="form-actions justify-between">
            <Link href={areaLink("/inv/devices")} className="btn-ghost">
              Cancel
            </Link>
            <button className="btn-primary">Add units</button>
          </div>
        </form>
      )}
    </div>
  );
}
