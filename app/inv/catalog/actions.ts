"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { ValidationError, number, requiredText, text } from "@/lib/validate";
import { logServerError } from "@/lib/errors";

export type ModelFormState = { error?: string } | undefined;

function fail(message: string, path = "/inv/catalog"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

// Model codes are read only by the Devices module (device codes are
// CATEGORYCODE-MODELCODE-00001); assets keep using category codes.
function modelCode(formData: FormData): string | null {
  const raw = text(formData, "code", 10);
  if (!raw) return null;
  const code = raw.toUpperCase();
  if (!/^[A-Z0-9]{1,10}$/.test(code)) {
    throw new ValidationError(
      "Model code can only contain letters and numbers (max 10).",
    );
  }
  return code;
}

function modelSaveError(
  error: { code?: string; message: string },
): string {
  if (error.code === "23505") {
    return "That model code is already used in this category.";
  }
  return "Could not save the model.";
}

// --- categories ---

export async function createCategory(formData: FormData) {
  const supabase = await createServerClient();
  try {
    const name = requiredText(formData, "name", "Category name", 80);
    const code = text(formData, "code", 12);
    if (code && !/^[A-Za-z0-9_-]+$/.test(code)) {
      throw new ValidationError("Code can only contain letters, numbers, - or _.");
    }
    const { error } = await supabase.from("categories").insert({
      name,
      code,
      parent_id: text(formData, "parent_id"),
    });
    if (error) {
      logServerError("catalog.createCategory", error);
      fail("Could not save the category.");
    }
  } catch (e) {
    if (e instanceof ValidationError) fail(e.message);
    throw e;
  }
  redirect("/inv/catalog");
}

export async function deleteCategory(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return;
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) {
    logServerError("catalog.deleteCategory", error);
    fail("Could not delete the category. Models or assets may still use it.");
  }
  redirect("/inv/catalog");
}

// --- models ---

export async function createModel(formData: FormData) {
  const supabase = await createServerClient();
  const categoryId = text(formData, "category_id");
  if (!categoryId) fail("Pick a category first.");
  try {
    const name = requiredText(formData, "name", "Model name", 120);
    const { error } = await supabase.from("models").insert({
      category_id: categoryId,
      name,
      code: modelCode(formData),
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
    });
    if (error) {
      logServerError("catalog.createModel", error);
      fail(modelSaveError(error), `/inv/catalog?category=${categoryId}`);
    }
  } catch (e) {
    if (e instanceof ValidationError) {
      fail(e.message, `/inv/catalog?category=${categoryId}`);
    }
    throw e;
  }
  redirect(`/inv/catalog?category=${categoryId}`);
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
    const { error } = await supabase
      .from("models")
      .update({
        name,
        code: modelCode(formData),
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
      })
      .eq("id", id);
    if (error) {
      logServerError("catalog.updateModel", error);
      return { error: modelSaveError(error) };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  revalidatePath("/inv/catalog");
  return {};
}

export async function deleteModel(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  const categoryId = text(formData, "category_id");
  if (!id) return;
  const { error } = await supabase.from("models").delete().eq("id", id);
  if (error) {
    logServerError("catalog.deleteModel", error);
    fail(
      "Could not delete the model. Assets may still use it.",
      `/inv/catalog?category=${categoryId}`,
    );
  }
  redirect(`/inv/catalog?category=${categoryId}`);
}
