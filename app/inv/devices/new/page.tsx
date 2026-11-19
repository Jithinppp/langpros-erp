import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { categoryOptions } from "@/lib/categories";
import { createDevices } from "../actions";

export default async function NewDevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const [models, categories, locations] = await Promise.all([
    supabase
      .from("models")
      .select("id, name, make, code, category_id")
      .not("code", "is", null)
      .order("name"),
    supabase.from("categories").select("*").order("name"),
    supabase.from("locations").select("id, name").order("name"),
  ]);

  const paths = new Map(
    categoryOptions(categories.data ?? []).map((option) => [
      option.id,
      option.path,
    ]),
  );
  const groups = new Map<string, { id: string; label: string }[]>();
  for (const model of models.data ?? []) {
    const label = paths.get(model.category_id) ?? "Other";
    const list = groups.get(label) ?? [];
    list.push({
      id: model.id,
      label: `${[model.make, model.name].filter(Boolean).join(" ")} · ${model.code}`,
    });
    groups.set(label, list);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/inv/devices" className="link-quiet">
          ← Devices
        </Link>
        <h1 className="page-title mt-2">Add units</h1>
        <p className="muted mt-1">
          Codes are generated per model, e.g. REC-LBB08-00001.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {groups.size === 0 ? (
        <p className="card text-sm text-muted">
          No model has a device code yet. Add one in{" "}
          <Link href="/inv/catalog" className="link-quiet">
            Catalog
          </Link>{" "}
          (Model → Code, e.g. LBB08) and give its category a code (e.g. REC).
        </p>
      ) : (
        <form action={createDevices} className="card space-y-5">
          <label>
            <span className="label">Model</span>
            <select name="model_id" required defaultValue="" className="select">
              <option value="" disabled>
                Choose a model…
              </option>
              {[...groups.entries()].map(([group, list]) => (
                <optgroup key={group} label={group}>
                  {list.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <div className="form-grid">
            <label>
              <span className="label">How many units</span>
              <input
                name="quantity"
                type="number"
                min={1}
                max={5000}
                defaultValue={1}
                required
                className="input"
              />
            </label>
            <label>
              <span className="label">Location</span>
              <select name="location_id" defaultValue="" className="select">
                <option value="">No location</option>
                {(locations.data ?? []).map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            <span className="label">Notes</span>
            <textarea name="notes" rows={2} maxLength={1000} className="input" />
          </label>

          <div className="form-actions justify-between">
            <Link href="/inv/devices" className="btn-ghost">
              Cancel
            </Link>
            <button type="submit" className="btn-primary">
              Add units
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
