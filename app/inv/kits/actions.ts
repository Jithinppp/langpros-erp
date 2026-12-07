"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { wouldCreateCycle } from "@/lib/kits";
import { text } from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

async function fail(message: string, path = "/inv/kits"): Promise<never> {
  redirect(await areaPath(`${path}?error=${encodeURIComponent(message)}`));
}

export async function assembleKit(formData: FormData) {
  const supabase = await createServerClient();
  const kitId = text(formData, "kit_id");
  const childIds = formData
    .getAll("child_id")
    .filter((v): v is string => typeof v === "string" && v !== "");
  if (!kitId) return fail("Missing kit.");
  if (childIds.length === 0) {
    return fail("Select at least one item.", `/inv/kits/${kitId}`);
  }

  // Only kits can have parents in a kit chain, so loading kits + the selected
  // children is enough to check target kind, bulk children, and cycles without
  // scanning the whole assets table.
  const [{ data: kits }, { data: children }] = await Promise.all([
    supabase.from("assets").select("id, parent_kit_id, kind").eq("kind", "kit"),
    supabase
      .from("assets")
      .select("id, parent_kit_id, kind, status")
      .in("id", childIds),
  ]);

  const targetKit = (kits ?? []).find((k) => k.id === kitId);
  if (!targetKit || targetKit.kind !== "kit") {
    return fail("Target asset is not a kit.");
  }

  const parentOf = new Map<string, string | null>();
  for (const row of [...(kits ?? []), ...(children ?? [])]) {
    parentOf.set(row.id, row.parent_kit_id);
  }

  for (const childId of childIds) {
    if (wouldCreateCycle(kitId, childId, parentOf)) {
      return fail(
        "Cannot add an item that would nest the kit inside itself.",
        `/inv/kits/${kitId}`,
      );
    }
    const child = (children ?? []).find((a) => a.id === childId);
    if (child && child.kind === "bulk") {
      return fail("Bulk items cannot go inside a kit.", `/inv/kits/${kitId}`);
    }
    if (child && child.parent_kit_id && child.parent_kit_id !== kitId) {
      return fail(
        "That item is already in another kit. Remove it there first.",
        `/inv/kits/${kitId}`,
      );
    }
    if (child && child.status !== "available") {
      return fail("Only available items can go into a kit.", `/inv/kits/${kitId}`);
    }
  }

  const { error } = await supabase
    .from("assets")
    .update({ parent_kit_id: kitId, location_id: null })
    .in("id", childIds);
  if (error) {
    logServerError("kits.assemble", error);
    return fail("Could not add those items to the kit.", `/inv/kits/${kitId}`);
  }
  redirect(
    await areaPath(
      `/inv/kits/${kitId}?ok=${encodeURIComponent(
        `Added ${childIds.length} ${childIds.length === 1 ? "item" : "items"} to the kit`,
      )}`,
    ),
  );
}

export async function removeFromKit(formData: FormData) {
  const supabase = await createServerClient();
  const childId = text(formData, "child_id");
  const kitId = text(formData, "kit_id");
  if (!childId || !kitId) return;

  const { data: kit } = await supabase
    .from("assets")
    .select("location_id")
    .eq("id", kitId)
    .single();

  const { data: child } = await supabase
    .from("assets")
    .select("parent_kit_id")
    .eq("id", childId)
    .single();
  if (child?.parent_kit_id !== kitId) {
    return fail("That item is not in this kit.", `/inv/kits/${kitId}`);
  }

  const { error } = await supabase
    .from("assets")
    .update({
      parent_kit_id: null,
      location_id: kit?.location_id ?? null,
    })
    .eq("id", childId)
    .eq("parent_kit_id", kitId);
  if (error) {
    logServerError("kits.removeFromKit", error);
    return fail("Could not remove the item from the kit.", `/inv/kits/${kitId}`);
  }
  redirect(
    await areaPath(`/inv/kits/${kitId}?ok=${encodeURIComponent("Removed from the kit")}`),
  );
}

export async function dismantleKit(formData: FormData) {
  const supabase = await createServerClient();
  const kitId = text(formData, "kit_id");
  if (!kitId) return;

  const { data: kit } = await supabase
    .from("assets")
    .select("location_id, status, kind")
    .eq("id", kitId)
    .single();
  if (kit?.kind !== "kit") {
    return fail("That asset is not a kit.", `/inv/kits/${kitId}`);
  }
  if (kit?.status === "checked_out") {
    return fail("Check the kit back in before dismantling it.", `/inv/kits/${kitId}`);
  }

  // Children go back to standalone at the kit's location. The kit keeps its
  // own status: an empty kit is not magically available again.
  const { error: unpackErr } = await supabase
    .from("assets")
    .update({
      parent_kit_id: null,
      location_id: kit?.location_id ?? null,
    })
    .eq("parent_kit_id", kitId);
  if (unpackErr) {
    logServerError("kits.dismantle.unpack", unpackErr);
    return fail("Could not dismantle the kit.", `/inv/kits/${kitId}`);
  }
  redirect(await areaPath(`/inv/kits?ok=${encodeURIComponent("Kit dismantled")}`));
}
