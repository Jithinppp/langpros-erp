"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function fail(message: string, path = "/inv/locations"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function createLocation(formData: FormData) {
  const supabase = await createServerClient();
  const name = str(formData, "name");
  if (!name) fail("Location name is required.");
  const { error } = await supabase.from("locations").insert({
    name,
    parent_id: str(formData, "parent_id"),
  });
  if (error) fail(error.message);
  redirect("/inv/locations");
}

export async function updateLocation(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  const name = str(formData, "name");
  if (!id || !name) fail("Location name is required.");
  const { error } = await supabase.from("locations").update({ name }).eq("id", id);
  if (error) fail(error.message);
  redirect("/inv/locations");
}

export async function deleteLocation(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  if (!id) return;
  const { error } = await supabase.from("locations").delete().eq("id", id);
  if (error) fail(error.message);
  redirect("/inv/locations");
}
