"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag } from "@/lib/assets";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { text } from "@/lib/validate";

function fail(message: string, caseId?: string): never {
  const path = caseId ? `/inv/cases/${caseId}` : "/inv/cases";
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

type CaseState = { error?: string; field?: string } | undefined;

// Case codes run FLC-00001 upward, the same generator as every other code.
// Creating redirects to the case page so unit filling comes next.
export async function createCase(
  _prev: CaseState,
  formData: FormData,
): Promise<CaseState> {
  const supabase = await createServerClient();

  const name = formData.get("name")?.toString().trim();
  const notes = formData.get("notes")?.toString().trim() || null;
  const locationId = formData.get("location_id")?.toString().trim() || null;
  if (!name) fail("Give the case a name.");

  const { data: n, error: counterError } = await supabase.rpc("next_case_number");
  if (counterError || !n) {
    logServerError("cases.nextCaseNumber", counterError);
    fail("Could not assign a case code.");
  }

  const { data, error } = await supabase
    .from("unit_cases")
    .insert({ code: generateAssetTag("FLC", n), name, notes, location_id: locationId })
    .select("id")
    .single();

  if (error || !data) {
    logServerError("cases.create", error);
    fail("Could not save the case.");
  }

  revalidatePath("/inv/cases");
  redirect(`/inv/cases/${data.id}`);
}

// Plain-form wrapper for server components that don't track state.
export async function updateCaseForm(formData: FormData) {
  await updateCase(undefined, formData);
  const id = formData.get("id")?.toString().trim();
  revalidatePath(`/inv/cases/${id ?? ""}`);
  revalidatePath("/inv/cases");
  const caseName = formData.get("name")?.toString().trim();
  redirect(
    `/inv/cases/${id ?? ""}?ok=${encodeURIComponent(
      caseName ? `Case saved · ${caseName}` : "Case saved",
    )}`,
  );
}

export async function updateCase(
  _prev: CaseState,
  formData: FormData,
): Promise<CaseState> {
  const supabase = await createServerClient();

  const id = formData.get("id")?.toString().trim();
  if (!id) return { error: "Missing case id." };
  const name = formData.get("name")?.toString().trim();
  if (!name) return { field: "name", error: "Give the case a name." };

  const { error } = await supabase
    .from("unit_cases")
    .update({
      name,
      notes: formData.get("notes")?.toString().trim() || null,
      location_id: formData.get("location_id")?.toString().trim() || null,
    })
    .eq("id", id);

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
  if (!caseId || !modelId) fail("Pick a model.", caseId ?? undefined);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5000) {
    fail("Quantity must be a whole number from 1 to 5000.", caseId ?? undefined);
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
    fail(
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
    fail("Could not add those units.", caseId ?? undefined);
  }

  revalidatePath(`/inv/cases/${caseId}`);
  revalidatePath("/inv/cases");
  redirect(
    `/inv/cases/${caseId}?ok=${encodeURIComponent(
      `Added ${quantity} ${quantity === 1 ? "unit" : "units"} to the case`,
    )}`,
  );
}

// Move one unit into a case by its typed code; an empty case field removes
// it. Membership is what a case QR stands for, so keep it true.
export async function setUnitCase(formData: FormData) {
  const supabase = await createServerClient();

  const caseId = formData.get("case_id")?.toString().trim() || null;
  const code = formData.get("unit_code")?.toString().trim().toUpperCase();
  if (!code) fail("Type a unit code like REC-00001.", caseId ?? undefined);

  const { data: unit } = await supabase
    .from("numbered_units")
    .select("id")
    .eq("code", code)
    .is("deleted_at", null)
    .maybeSingle();

  if (!unit) fail(`No unit named ${code}.`, caseId ?? undefined);

  const { error } = await supabase
    .from("numbered_units")
    .update({ case_id: caseId, updated_at: new Date().toISOString() })
    .eq("id", unit.id);

  if (error) {
    logServerError("cases.setUnit", error);
    fail(`Could not move ${code}.`, caseId ?? undefined);
  }

  if (caseId) revalidatePath(`/inv/cases/${caseId}`);
  revalidatePath("/inv/cases");
  redirect(
    caseId
      ? `/inv/cases/${caseId}?ok=${encodeURIComponent(`Moved ${code}`)}`
      : "/inv/cases",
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

  // Units that lived in this case are released back to the pool
  // (case_id is on delete set null in the database), so deleting a
  // case never deletes gear.
  const { error } = await supabase.from("unit_cases").delete().eq("id", id);
  if (error) {
    logServerError("cases.delete", error);
    fail("Could not delete the case. Units may still reference it.");
  }

  revalidatePath("/inv/cases");
  redirect(
    `/inv/cases?ok=${encodeURIComponent(
      `Case removed · ${caseCode ? `${caseCode} ` : ""}${caseName}`.trim(),
    )}`,
  );
}
