import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import { updateCaseForm, setUnitCase, addUnitsToCase } from "../actions";
import type { AssetStatus } from "@/lib/types";

type CaseRow = {
  id: string;
  code: string;
  name: string;
  notes: string | null;
};

type UnitRow = {
  id: string;
  code: string;
  status: AssetStatus;
  models: { name: string | null; make: string | null } | null;
};

export default async function CaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createServerClient();

  const { data: raw } = await supabase
    .from("unit_cases")
    .select("id, code, name, notes")
    .eq("id", id)
    .single();
  if (!raw) notFound();
  const unitCase = raw as unknown as CaseRow;

  // Only models that actually hold numbered units belong in a case —
  // serialized and bulk gear never rides in one.
  const { data: allModels } = await supabase
    .from("models")
    .select("id, name, make")
    .order("name");
  const modelStock = await Promise.all(
    ((allModels ?? []) as { id: string; name: string; make: string | null }[]).map(
      async (model) => {
        const { count } = await supabase
          .from("numbered_units")
          .select("id", { head: true, count: "exact" })
          .eq("model_id", model.id)
          .is("deleted_at", null);
        return { model, count: count ?? 0 };
      },
    ),
  );
  const models = modelStock
    .filter((entry) => entry.count > 0)
    .map((entry) => entry.model);

  const { data: units } = await supabase
    .from("numbered_units")
    .select("id, code, status, models(name, make)")
    .eq("case_id", id)
    .is("deleted_at", null)
    .order("code");
  const members = (units ?? []) as unknown as UnitRow[];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">{unitCase.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="badge bg-page font-mono text-muted">
                {unitCase.code}
              </span>
              <span className="badge bg-page text-muted">
                {members.length} {members.length === 1 ? "unit" : "units"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/inv/cases/${unitCase.id}/label?format=qr`}
              target="_blank"
              className="btn-ghost"
            >
              QR label
            </Link>
            <Link
              href={`/inv/cases/${unitCase.id}/label?format=barcode`}
              target="_blank"
              className="btn-ghost"
            >
              Barcode label
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Units in this case</h2>

        {members.length === 0 ? (
          <p className="muted">No units assigned to this case yet.</p>
        ) : (
          <ul className="row-divide">
            {members.map((unit) => (
              <li
                key={unit.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <Link
                    href={`/inv/devices/${unit.id}`}
                    className="font-mono text-[13px] font-medium text-brand"
                  >
                    {unit.code}
                  </Link>
                  <span className="ml-2 text-sm text-ink">
                    {[unit.models?.make, unit.models?.name]
                      .filter(Boolean)
                      .join(" ")}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={unit.status} />
                  <form action={setUnitCase}>
                    <input type="hidden" name="case_id" value="" />
                    <input type="hidden" name="unit_code" value={unit.code} />
                    <button className="btn-small">Remove</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form action={setUnitCase} className="mt-2 flex gap-2">
          <input type="hidden" name="case_id" value={unitCase.id} />
          <input
            name="unit_code"
            placeholder="Add one unit by code (REC-00042)"
            className="input font-mono"
          />
          <button className="btn-primary shrink-0">Add unit</button>
        </form>

        <form
          action={addUnitsToCase}
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <input type="hidden" name="case_id" value={unitCase.id} />
          <label>
            <span className="label">Fill with units</span>
            <select name="model_id" required className="input select">
              <option value="">— pick a model —</option>
              {(models ?? []).map((model) => (
                <option key={model.id} value={model.id}>
                  {[model.make, model.name].filter(Boolean).join(" ")}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Quantity</span>
            <input
              name="quantity"
              type="number"
              min={1}
              max={5000}
              defaultValue={100}
              placeholder="e.g. 100"
              required
              className="input w-24"
            />
          </label>
          <button className="btn-primary shrink-0">Add units</button>
          <p className="w-full text-xs text-muted">
            Takes the next free units of that model — available, not deleted,
            not already in another case.
          </p>
        </form>
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Edit case</h2>
        <form action={updateCaseForm} className="form-stack max-w-xl">
          <input type="hidden" name="id" value={unitCase.id} />
          <div className="form-grid">
            <label>
              <span className="label">Name</span>
              <input
                name="name"
                defaultValue={unitCase.name}
                placeholder="e.g. Rack 1"
                required
                maxLength={120}
                className="input"
              />
            </label>
            <label>
              <span className="label">Notes</span>
              <input
                name="notes"
                defaultValue={unitCase.notes ?? ""}
                placeholder="Lock number, wheels, anything odd"
                maxLength={240}
                className="input"
              />
            </label>
          </div>
          <div className="form-actions justify-end">
            <button className="btn-primary">Save case</button>
          </div>
        </form>
      </section>
    </div>
  );
}
