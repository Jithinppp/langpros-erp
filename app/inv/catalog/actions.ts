"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function num(formData: FormData, key: string): number | null {
  const v = str(formData, key);
  if (v === null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function fail(message: string, path = "/inv/catalog"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

// --- categories ---

export async function createCategory(formData: FormData) {
  const supabase = await createServerClient();
  const name = str(formData, "name");
  if (!name) fail("Category name is required.");
  const { error } = await supabase.from("categories").insert({
    name,
    code: str(formData, "code"),
    parent_id: str(formData, "parent_id"),
  });
  if (error) fail(error.message);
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
  const name = str(formData, "name");
  if (!categoryId || !name) fail("Category and model name are required.");
  const { error } = await supabase.from("models").insert({
    category_id: categoryId,
    name,
    make: str(formData, "make"),
    description: str(formData, "description"),
    weight_kg: num(formData, "weight_kg"),
    dimensions: str(formData, "dimensions"),
    replacement_cost: num(formData, "replacement_cost"),
  });
  if (error) fail(error.message, `/inv/catalog?category=${categoryId}`);
  redirect(`/inv/catalog?category=${categoryId}`);
}

export async function updateModel(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  const categoryId = str(formData, "category_id");
  if (!id) return;
  const { error } = await supabase
    .from("models")
    .update({
      name: str(formData, "name"),
      make: str(formData, "make"),
      description: str(formData, "description"),
      weight_kg: num(formData, "weight_kg"),
      dimensions: str(formData, "dimensions"),
      replacement_cost: num(formData, "replacement_cost"),
    })
    .eq("id", id);
  if (error) fail(error.message, `/inv/catalog?category=${categoryId}`);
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
