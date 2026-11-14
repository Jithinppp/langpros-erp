"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { wouldCreateCycle } from "@/lib/kits";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function fail(message: string, path = "/inv/kits"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function assembleKit(formData: FormData) {
  const supabase = await createServerClient();
  const kitId = str(formData, "kit_id");
  const childIds = formData.getAll("child_id").filter((v): v is string => typeof v === "string" && v !== "");
  if (!kitId || childIds.length === 0) fail("Select at least one item.");

  const { data: assets } = await supabase
    .from("assets")
    .select("id, parent_kit_id, kind");
  const parentOf = new Map(
    (assets ?? []).map((a) => [a.id, a.parent_kit_id] as [string, string | null]),
  );

  for (const childId of childIds) {
    if (wouldCreateCycle(kitId, childId, parentOf)) {
      fail("Cannot add an item that would nest the kit inside itself.");
    }
    const child = (assets ?? []).find((a) => a.id === childId);
    if (child && child.kind === "bulk") {
      fail("Bulk items cannot go inside a kit.");
    }
  }

  const { error } = await supabase
    .from("assets")
    .update({ parent_kit_id: kitId, location_id: null })
    .in("id", childIds);
  if (error) fail(error.message, `/inv/kits/${kitId}`);
  redirect(`/inv/kits/${kitId}`);
}

export async function removeFromKit(formData: FormData) {
  const supabase = await createServerClient();
  const childId = str(formData, "child_id");
  const kitId = str(formData, "kit_id");
  if (!childId) return;
  await supabase
    .from("assets")
    .update({ parent_kit_id: null })
    .eq("id", childId);
  redirect(`/inv/kits/${kitId}`);
}

export async function dismantleKit(formData: FormData) {
  const supabase = await createServerClient();
  const kitId = str(formData, "kit_id");
  if (!kitId) return;

  // Children go back to standalone; the empty kit stays available for refilling.
  await supabase
    .from("assets")
    .update({ parent_kit_id: null })
    .eq("parent_kit_id", kitId);
  await supabase
    .from("assets")
    .update({ status: "available" })
    .eq("id", kitId);
  redirect("/inv/kits");
}
