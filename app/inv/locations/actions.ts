"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { ValidationError, requiredText, text } from "@/lib/validate";
import { logServerError } from "@/lib/errors";

export type LocationFormState = { error?: string } | undefined;

function fail(message: string, path = "/inv/locations"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function createLocation(formData: FormData) {
  const supabase = await createServerClient();
  let name: string;
  try {
    name = requiredText(formData, "name", "Location name", 80);
  } catch (e) {
    if (e instanceof ValidationError) fail(e.message);
    throw e;
  }
  const { error } = await supabase.from("locations").insert({
    name,
    parent_id: text(formData, "parent_id"),
  });
  if (error) {
    logServerError("locations.create", error);
    fail("Could not save the location.");
  }
  redirect(`/inv/locations?ok=${encodeURIComponent(`Location saved · ${name}`)}`);
}

export async function updateLocation(
  _prev: LocationFormState,
  formData: FormData,
): Promise<LocationFormState> {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return { error: "Missing location id." };
  let name: string;
  try {
    name = requiredText(formData, "name", "Location name", 80);
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  const { error } = await supabase.from("locations").update({ name }).eq("id", id);
  if (error) {
    logServerError("locations.update", error);
    return { error: "Could not save the changes." };
  }
  revalidatePath("/inv/locations");
  return {};
}

export async function deleteLocation(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return;
  const { data: existing } = await supabase
    .from("locations")
    .select("name")
    .eq("id", id)
    .single();
  const locName = existing?.name ?? "location";
  const { error } = await supabase.from("locations").delete().eq("id", id);
  if (error) {
    logServerError("locations.delete", error);
    fail(
      "Could not delete the location. Sub-locations or assets may still use it.",
    );
  }
  redirect(`/inv/locations?ok=${encodeURIComponent(`Location removed · ${locName}`)}`);
}
