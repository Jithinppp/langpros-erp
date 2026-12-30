"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { ValidationError, number, requiredText, text } from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

export type ModelFormState = { error?: string } | undefined;
export type CategoryFormState = { error?: string } | undefined;

async function fail(message: string, path = "/inv/catalog"): Promise<never> {
  redirect(await areaPath(`${path}?error=${encodeURIComponent(message)}`));
}

// --- categories ---

// Codes become the tag prefix, so two categories must never share one.
// Compare case-insensitively rather than with ilike: "_" is a LIKE wildcard.
async function categoryCodeTaken(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  code: string,
  exceptId?: string,
) {
  if (!code) return false;
  const { data } = await supabase.from("categories").select("id, code");
  return (data ?? []).some(
    (row) =>
      row.id !== exceptId &&
      (row.code ?? "").trim().toUpperCase() === code.trim().toUpperCase(),
  );
}


export async function createCategory(formData: FormData) {
  const supabase = await createServerClient();
  let name = "";
  try {
    name = requiredText(formData, "name", "Category name", 80);
    const code = text(formData, "code", 12);
    if (code && !/^[A-Za-z0-9_-]+$/.test(code)) {
      throw new ValidationError("Code can only contain letters, numbers, - or _.");
    }
    if (code && (await categoryCodeTaken(supabase, code))) {
      throw new ValidationError("That code is already used by another category.");
    }
    const { error } = await supabase.from("categories").insert({
      name,
      code,
      parent_id: text(formData, "parent_id"),
    });
    if (error) {
      logServerError("catalog.createCategory", error);
      return fail("Could not save the category.");
    }
  } catch (e) {
    if (e instanceof ValidationError) return fail(e.message);
    throw e;
  }
  redirect(await areaPath(`/inv/catalog?ok=${encodeURIComponent(`Category saved · ${name}`)}`));
}

export async function updateCategory(
  _prev: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return { error: "Missing category." };
  try {
    const name = requiredText(formData, "name", "Category name", 80);
    const code = text(formData, "code", 12);
    if (code && !/^[A-Za-z0-9_-]+$/.test(code)) {
      throw new ValidationError("Code can only contain letters, numbers, - or _.");
    }
    if (code && (await categoryCodeTaken(supabase, code, id))) {
      return { error: "That code is already used by another category." };
    }
    const { error } = await supabase
      .from("categories")
      .update({ name, code })
      .eq("id", id);
    if (error) {
      logServerError("catalog.updateCategory", error);
      return { error: "Could not save the category." };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  revalidatePath("/inv/catalog");
  return {};
}

export async function deleteCategory(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return { error: "Missing category." };
  const { data: existing } = await supabase
    .from("categories")
    .select("name")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!existing) return { error: "That category was not found." };
  const catName = existing.name ?? "category";

  // Archive the category, its subcategories and their models together so the
  // live catalog tree never points at a half-archived branch.
  const { data: all } = await supabase
    .from("categories")
    .select("id, parent_id")
    .is("deleted_at", null);
  const ids = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const row of (all ?? []) as { id: string; parent_id: string | null }[]) {
      if (row.parent_id && ids.has(row.parent_id) && !ids.has(row.id)) {
        ids.add(row.id);
        grew = true;
      }
    }
  }
  const now = new Date().toISOString();
  const [{ error: modelsError }, { error }] = await Promise.all([
    supabase
      .from("models")
      .update({ deleted_at: now })
      .in("category_id", [...ids])
      .is("deleted_at", null),
    supabase
      .from("categories")
      .update({ deleted_at: now })
      .in("id", [...ids])
      .is("deleted_at", null),
  ]);
  if (error || modelsError) {
    logServerError("catalog.deleteCategory", error ?? modelsError);
    return { error: "Could not archive the category." };
  }
  revalidatePath("/inv/catalog");
  revalidatePath("/pm-inv/catalog");
  return { receipt: catName };
}

// --- models ---

export async function createModel(formData: FormData) {
  const supabase = await createServerClient();
  const categoryId = text(formData, "category_id");
  if (!categoryId) return fail("Pick a category first.");
  let name = "";
  try {
    name = requiredText(formData, "name", "Model name", 120);
    const { error } = await supabase.from("models").insert({
      category_id: categoryId,
      name,
      make: text(formData, "make", 80),
      description: text(formData, "description", 500),
      weight_kg: number(formData, "weight_kg", "Weight", {
        min: 0,
        max: 100000,
      }),
      dimensions: text(formData, "dimensions", 120),
      replacement_cost: number(formData, "replacement_cost", "Replacement cost", {
        min: 0,
        max: 100000000,
      }),
      day_rate: number(formData, "day_rate", "Hire rate / day", {
        min: 0,
        max: 100000000,
      }),
      week_rate: number(formData, "week_rate", "Hire rate / week", {
        min: 0,
        max: 100000000,
      }),
      is_numbered: formData.get("is_numbered") === "on",
    });
    if (error) {
      logServerError("catalog.createModel", error);
      return fail("Could not save the model.", `/inv/catalog?category=${categoryId}`);
    }
  } catch (e) {
    if (e instanceof ValidationError) {
      return fail(e.message, `/inv/catalog?category=${categoryId}`);
    }
    throw e;
  }
  redirect(
    await areaPath(
      `/inv/catalog?category=${categoryId}&ok=${encodeURIComponent(`Model saved · ${name}`)}`,
    ),
  );
}

export async function updateModel(
  _prev: ModelFormState,
  formData: FormData,
): Promise<ModelFormState> {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return { error: "Missing model id." };
  try {
    const name = requiredText(formData, "name", "Model name", 120);
    const categoryId = text(formData, "category_id");
    const { error } = await supabase
      .from("models")
      .update({
        ...(categoryId ? { category_id: categoryId } : {}),
        name,
        make: text(formData, "make", 80),
        description: text(formData, "description", 500),
        weight_kg: number(formData, "weight_kg", "Weight", {
          min: 0,
          max: 100000,
        }),
        dimensions: text(formData, "dimensions", 120),
        replacement_cost: number(formData, "replacement_cost", "Replacement cost", {
          min: 0,
          max: 100000000,
        }),
        day_rate: number(formData, "day_rate", "Hire rate / day", {
          min: 0,
          max: 100000000,
        }),
        week_rate: number(formData, "week_rate", "Hire rate / week", {
          min: 0,
          max: 100000000,
        }),
        is_numbered: formData.get("is_numbered") === "on",
      })
      .eq("id", id);
    if (error) {
      logServerError("catalog.updateModel", error);
      return { error: "Could not save the changes." };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  revalidatePath("/inv/catalog");
  return {};
}

export async function deleteModels(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();
  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one model." };
  const { error } = await supabase
    .from("models")
    .update({ deleted_at: new Date().toISOString() })
    .in("id", ids)
    .is("deleted_at", null);
  if (error) {
    logServerError("catalog.deleteModels", error);
    return { error: "Could not archive the selected models." };
  }
  revalidatePath("/inv/catalog");
  revalidatePath("/pm-inv/catalog");
  return { receipt: `${ids.length} model${ids.length === 1 ? "" : "s"}` };
}

export async function deleteModel(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return { error: "Missing model." };
  const { data: existing } = await supabase
    .from("models")
    .select("name")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!existing) return { error: "That model was not found." };
  const modelName = existing.name ?? "model";
  const { error } = await supabase
    .from("models")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null);
  if (error) {
    logServerError("catalog.deleteModel", error);
    return { error: "Could not archive the model." };
  }
  revalidatePath("/inv/catalog");
  revalidatePath("/pm-inv/catalog");
  return { receipt: modelName };
}
