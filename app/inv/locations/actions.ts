"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { ValidationError, requiredText, text } from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

export type LocationFormState = { error?: string } | undefined;

async function fail(message: string, path = "/inv/locations"): Promise<never> {
  redirect(await areaPath(`${path}?error=${encodeURIComponent(message)}`));
}

export async function createLocation(formData: FormData) {
  const supabase = await createServerClient();
  let name: string;
  try {
    name = requiredText(formData, "name", "Location name", 80);
  } catch (e) {
    if (e instanceof ValidationError) return fail(e.message);
    throw e;
  }
  const { error } = await supabase.from("locations").insert({
    name,
    parent_id: text(formData, "parent_id"),
  });
  if (error) {
    logServerError("locations.create", error);
    return fail("Could not save the location.");
  }
  redirect(await areaPath(`/inv/locations?ok=${encodeURIComponent(`Location saved · ${name}`)}`));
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
    .is("deleted_at", null)
    .maybeSingle();
  if (!existing) return fail("That location was not found.");
  const locName = existing.name ?? "location";

  const { data: all } = await supabase
    .from("locations")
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

  const { error } = await supabase
    .from("locations")
    .update({ deleted_at: new Date().toISOString() })
    .in("id", [...ids])
    .is("deleted_at", null);
  if (error) {
    logServerError("locations.delete", error);
    return fail("Could not archive the location.");
  }
  redirect(await areaPath(`/inv/locations?ok=${encodeURIComponent(`Location archived · ${locName}`)}`));
}
