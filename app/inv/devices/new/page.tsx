import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { purchaseLine } from "@/lib/purchases";
import { createDevices } from "../actions";
import SelectMenu from "@/components/select-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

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
        .is("deleted_at", null)
        .eq("is_numbered", true)
        .order("name"),
      supabase
        .from("locations")
        .select("id, name")
        .is("deleted_at", null)
        .order("name"),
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
          <div>
            <span className="label">Model</span>
            <SelectMenu
              name="model_id"
              ariaLabel="Model"
              defaultValue=""
              options={[{ value: "", label: "— pick a model —" }]}
              groups={[...groups.values()].map((group) => ({
                label: `${group.name}${group.code ? ` (${group.code})` : " — no code"}`,
                options: group.models.map((model) => ({
                  value: model.id,
                  label: [model.make, model.name].filter(Boolean).join(" "),
                })),
              }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="label">Quantity</span>
              <Input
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
            <div>
              <span className="label">Location</span>
              <SelectMenu
                name="location_id"
                ariaLabel="Location"
                defaultValue=""
                options={[
                  { value: "", label: "— none —" },
                  ...(locations ?? []).map((location) => ({
                    value: location.id,
                    label: location.name,
                  })),
                ]}
              />
            </div>
          </div>

          <label>
            <span className="label">Serials (optional)</span>
            <Textarea
              name="serials"
              rows={3}
              maxLength={50000}
              placeholder={"One serial per line — the first units get them in code order.\nMost batches leave this empty."}
              className="input"
            />
          </label>

          <label>
            <span className="label">Notes</span>
            <Input
              name="notes"
              maxLength={500}
              placeholder="Optional — e.g. event stock"
              className="input"
            />
          </label>

          <section
            aria-labelledby="purchase-heading"
            className="space-y-4 rounded-[var(--radius-popover)] bg-soft/50 p-5"
          >
            <h2 id="purchase-heading" className="card-title">
              Purchase (optional)
            </h2>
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
                  <Input
                    name="purchase_supplier_new"
                    maxLength={120}
                    placeholder="Type a name to add it"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Invoice no</span>
                  <Input
                    name="purchase_invoice"
                    maxLength={60}
                    placeholder="e.g. INV-2026-041"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Purchase date</span>
                  <Input
                    name="purchase_date"
                    type="date"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Total cost</span>
                  <Input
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
          </section>

          <p className="muted text-[13px]">
            The category needs a code in Catalog. Codes are never reused, so a
            failed batch leaves a gap rather than a duplicate.
          </p>

          <div className="form-actions justify-between">
            <Link href={areaLink("/inv/devices")} className="btn-ghost">
              Cancel
            </Link>
            <Button>Add units</Button>
          </div>
        </form>
      )}
    </div>
  );
}
