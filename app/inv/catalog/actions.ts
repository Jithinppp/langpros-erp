"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { ValidationError, number, requiredText, text } from "@/lib/validate";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function fail(message: string, path = "/inv/catalog"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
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
      parent_id: str(formData, "parent_id"),
    });
    if (error) fail(error.message);
  } catch (e) {
    if (e instanceof ValidationError) fail(e.message);
    throw e;
  }
  redirect("/inv/catalog");
}

export async function deleteCategory(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  if (!id) return;
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) fail(error.message);
  redirect("/inv/catalog");
}

// --- models ---

export async function createModel(formData: FormData) {
  const supabase = await createServerClient();
  const categoryId = str(formData, "category_id");
  if (!categoryId) fail("Pick a category first.");
  try {
    const name = requiredText(formData, "name", "Model name", 120);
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
    });
    if (error) fail(error.message, `/inv/catalog?category=${categoryId}`);
  } catch (e) {
    if (e instanceof ValidationError) {
      fail(e.message, `/inv/catalog?category=${categoryId}`);
    }
    throw e;
  }
  redirect(`/inv/catalog?category=${categoryId}`);
}

export async function updateModel(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  const categoryId = str(formData, "category_id");
  if (!id) return;
  try {
    const name = requiredText(formData, "name", "Model name", 120);
    const { error } = await supabase
      .from("models")
      .update({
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
      })
      .eq("id", id);
    if (error) fail(error.message, `/inv/catalog?category=${categoryId}`);
  } catch (e) {
    if (e instanceof ValidationError) {
      fail(e.message, `/inv/catalog?category=${categoryId}`);
    }
    throw e;
  }
  redirect(`/inv/catalog?category=${categoryId}`);
}

export async function deleteModel(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  const categoryId = str(formData, "category_id");
  if (!id) return;
  const { error } = await supabase.from("models").delete().eq("id", id);
  if (error) fail(error.message, `/inv/catalog?category=${categoryId}`);
  redirect(`/inv/catalog?category=${categoryId}`);
}
