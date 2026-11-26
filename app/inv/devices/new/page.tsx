import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { createDevices } from "../actions";

type ModelOption = {
  id: string;
  name: string;
  make: string | null;
  categories: { id: string; name: string; code: string | null } | null;
};

export default async function NewDevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();

  const [{ data: models }, { data: locations }] = await Promise.all([
    supabase
      .from("models")
      .select("id, name, make, categories(id, name, code)")
      .order("name"),
    supabase.from("locations").select("id, name").order("name"),
  ]);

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

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {options.length === 0 ? (
        <div className="card space-y-3">
          <p className="muted">
            The catalog has no models yet. Add a category (e.g. Receivers, code
            REC) and a model (e.g. LBB4502/08, make Bosch) first.
          </p>
          <Link href="/inv/catalog" className="btn-ghost">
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

          <p className="muted text-[12.5px]">
            The category needs a code in Catalog. Codes are never reused, so a
            failed batch leaves a gap rather than a duplicate.
          </p>

          <div className="form-actions justify-between">
            <Link href="/inv/devices" className="btn-ghost">
              Cancel
            </Link>
            <button className="btn-primary">Add units</button>
          </div>
        </form>
      )}
    </div>
  );
}
