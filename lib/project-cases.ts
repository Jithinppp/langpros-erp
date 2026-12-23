// Flight cases booked on a project are references to unit_cases; numbered
// units stay in their own table. These helpers fold the units inside those
// cases into per-model totals without touching inventory. Pure so they test
// without the database.

export type CaseUnitLike = {
  case_id: string | null;
  model_id: string | null;
  models?: { name: string | null; make: string | null } | null;
};

export type CaseModelSummary = {
  modelId: string;
  label: string;
  make: string | null;
  quantity: number;
  /** Units of this model per flight case id. */
  byCase: Record<string, number>;
};

// Group units by model across the cases that hold them. Ignore rows with no
// model or case, and keep the total + per-case breakdown for display.
export function summarizeCaseUnits(units: CaseUnitLike[]): CaseModelSummary[] {
  const byModel = new Map<string, CaseModelSummary>();
  for (const unit of units) {
    if (!unit.case_id || !unit.model_id) continue;
    let row = byModel.get(unit.model_id);
    if (!row) {
      row = {
        modelId: unit.model_id,
        label: unit.models?.name ?? "Unnamed model",
        make: unit.models?.make ?? null,
        quantity: 0,
        byCase: {},
      };
      byModel.set(unit.model_id, row);
    }
    row.quantity += 1;
    row.byCase[unit.case_id] = (row.byCase[unit.case_id] ?? 0) + 1;
  }
  return [...byModel.values()].sort(
    (a, b) => a.label.localeCompare(b.label) || a.modelId.localeCompare(b.modelId),
  );
}
