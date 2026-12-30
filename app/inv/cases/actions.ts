"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag } from "@/lib/assets";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";
import { text } from "@/lib/validate";

async function fail(message: string, caseId?: string): Promise<never> {
  const path = caseId ? `/inv/cases/${caseId}` : "/inv/cases";
  redirect(await areaPath(`${path}?error=${encodeURIComponent(message)}`));
}

type CaseState = { error?: string; field?: string } | undefined;

// Case codes run FLC-00001 upward, the same generator as every other code.
// Creating redirects to the case page so unit filling comes next.
export async function createCase(
  _prev: CaseState,
  formData: FormData,
): Promise<CaseState> {
  const supabase = await createServerClient();

  const name = text(formData, "name", 120);
  const notes = text(formData, "notes", 240);
  const locationId = text(formData, "location_id", 36);
  if (!name) return fail("Give the case a name.");

  const { data: n, error: counterError } = await supabase.rpc("next_case_number");
  if (counterError || !n) {
    logServerError("cases.nextCaseNumber", counterError);
    return fail("Could not assign a case code.");
  }

  const { data, error } = await supabase
    .from("unit_cases")
    .insert({ code: generateAssetTag("FLC", n), name, notes, location_id: locationId })
    .select("id")
    .single();

  if (error || !data) {
    logServerError("cases.create", error);
    return fail("Could not save the case.");
  }

  revalidatePath("/inv/cases");
  redirect(await areaPath(`/inv/cases/${data.id}`));
}

// Plain-form wrapper for server components that don't track state.
export async function updateCaseForm(formData: FormData) {
  await updateCase(undefined, formData);
  const id = formData.get("id")?.toString().trim();
  revalidatePath(`/inv/cases/${id ?? ""}`);
  revalidatePath("/inv/cases");
  const caseName = formData.get("name")?.toString().trim();
  redirect(
    await areaPath(
      `/inv/cases/${id ?? ""}?ok=${encodeURIComponent(
        caseName ? `Case saved · ${caseName}` : "Case saved",
      )}`,
    ),
  );
}

export async function updateCase(
  _prev: CaseState,
  formData: FormData,
): Promise<CaseState> {
  const supabase = await createServerClient();

  const id = formData.get("id")?.toString().trim();
  if (!id) return { error: "Missing case id." };
  const name = text(formData, "name", 120);
  if (!name) return { field: "name", error: "Give the case a name." };

  const { error } = await supabase
    .from("unit_cases")
    .update({
      name,
      notes: text(formData, "notes", 240),
      location_id: text(formData, "location_id", 36),
    })
    .eq("id", id)
    .is("deleted_at", null);

  if (error) {
    logServerError("cases.update", error);
    return { error: friendlyDbError(error) ?? "Could not save the changes." };
  }

  revalidatePath(`/inv/cases/${id}`);
  revalidatePath("/inv/cases");
  return {};
}

// Bulk case filling: scoop up the next free units of one model.
export async function addUnitsToCase(formData: FormData) {
  const supabase = await createServerClient();

  const caseId = formData.get("case_id")?.toString().trim();
  const modelId = formData.get("model_id")?.toString().trim();
  const quantity = Number(formData.get("quantity") ?? 1);
  if (!caseId || !modelId) return fail("Pick a model.", caseId ?? undefined);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5000) {
    return fail("Quantity must be a whole number from 1 to 5000.", caseId ?? undefined);
  }

  // Free = available, not deleted, and not already living in some case.
  const { data: free } = await supabase
    .from("numbered_units")
    .select("id")
    .eq("model_id", modelId)
    .eq("status", "available")
    .is("deleted_at", null)
    .is("case_id", null)
    .order("code")
    .limit(quantity);

  if ((free ?? []).length < quantity) {
    return fail(
      `Only ${free?.length ?? 0} ${free?.length === 1 ? "unit is" : "units are"} free for that model — the rest are out, deleted, or already in a case.`,
      caseId ?? undefined,
    );
  }

  const { error } = await supabase
    .from("numbered_units")
    .update({ case_id: caseId, updated_at: new Date().toISOString() })
    .in(
      "id",
      (free ?? []).map((unit) => unit.id),
    );
  if (error) {
    logServerError("cases.addUnits", error);
    return fail("Could not add those units.", caseId ?? undefined);
  }

  revalidatePath(`/inv/cases/${caseId}`);
  revalidatePath("/inv/cases");
  redirect(
    await areaPath(
      `/inv/cases/${caseId}?ok=${encodeURIComponent(
        `Added ${quantity} ${quantity === 1 ? "unit" : "units"} to the case`,
      )}`,
    ),
  );
}

// Move one unit into a case by its typed code; an empty case field removes
// it. Membership is what a case QR stands for, so keep it true.
export async function setUnitCase(formData: FormData) {
  const supabase = await createServerClient();

  const caseId = formData.get("case_id")?.toString().trim() || null;
  const code = formData.get("unit_code")?.toString().trim().toUpperCase();
  if (!code) return fail("Type a unit code like REC-00001.", caseId ?? undefined);

  const { data: unit } = await supabase
    .from("numbered_units")
    .select("id, status")
    .eq("code", code)
    .is("deleted_at", null)
    .maybeSingle();

  if (!unit) return fail(`No unit named ${code}.`, caseId ?? undefined);
  // Case membership is how an out unit is checked back in; moving it would
  // hide the open checkout from the case that can close it.
  if (unit.status === "checked_out") {
    return fail(`Check ${code} back in before moving it.`, caseId ?? undefined);
  }

  const { error } = await supabase
    .from("numbered_units")
    .update({ case_id: caseId, updated_at: new Date().toISOString() })
    .eq("id", unit.id);

  if (error) {
    logServerError("cases.setUnit", error);
    return fail(`Could not move ${code}.`, caseId ?? undefined);
  }

  if (caseId) revalidatePath(`/inv/cases/${caseId}`);
  revalidatePath("/inv/cases");
  redirect(
    await areaPath(
      caseId
        ? `/inv/cases/${caseId}?ok=${encodeURIComponent(`Moved ${code}`)}#units-in-case`
        : "/inv/cases",
    ),
  );
}

export async function deleteCase(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return;

  const { data: existing } = await supabase
    .from("unit_cases")
    .select("name, code")
    .eq("id", id)
    .single();
  const caseName = existing?.name ?? "case";
  const caseCode = existing?.code ?? "";

  // Deleting the case empties case_id on its units, so an out unit could no
  // longer be found by the case check-in that closes its checkout.
  const { count: out } = await supabase
    .from("numbered_units")
    .select("id", { head: true, count: "exact" })
    .eq("case_id", id)
    .eq("status", "checked_out")
    .is("deleted_at", null);
  if (out) {
    return fail(
      `Check the ${out} ${out === 1 ? "unit" : "units"} in this case back in first.`,
      id,
    );
  }

  const { count: planned } = await supabase
    .from("project_items")
    .select("id", { head: true, count: "exact" })
    .eq("case_id", id);
  if (planned) {
    return fail(
      `Remove ${caseCode ? `${caseCode} ` : "this case "}from ${planned === 1 ? "its project" : `${planned} projects`} first.`,
      id,
    );
  }

  // Archive the case and release the units back to the pool; gear is never
  // deleted and the archived case row stays for history.
  const [{ error: unitsError }, { error }] = await Promise.all([
    supabase
      .from("numbered_units")
      .update({ case_id: null, updated_at: new Date().toISOString() })
      .eq("case_id", id),
    supabase
      .from("unit_cases")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .is("deleted_at", null),
  ]);
  if (error || unitsError) {
    logServerError("cases.delete", error ?? unitsError);
    return fail("Could not archive the case.", id);
  }

  revalidatePath("/inv/cases");
  redirect(
    await areaPath(
      `/inv/cases?ok=${encodeURIComponent(
        `Case archived · ${caseCode ? `${caseCode} ` : ""}${caseName}`.trim(),
      )}`,
    ),
  );
}
