"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/errors";
import type { Condition } from "@/lib/types";

const CONDITIONS: Condition[] = ["excellent", "good", "fair", "poor"];

export async function checkoutAsset(formData: FormData) {
  const supabase = await createServerClient();
  const assetId = formData.get("asset_id")?.toString().trim();
  const condition = formData.get("condition")?.toString() as Condition;
  const notes = formData.get("notes")?.toString().trim() || null;

  if (!assetId || !CONDITIONS.includes(condition)) {
    redirect(`/tech?error=${encodeURIComponent("Pick a condition first.")}`);
  }

  const { error } = await supabase.rpc("checkout_asset", {
    p_asset: assetId,
    p_condition: condition,
    p_notes: notes,
  });
  if (error) {
    logServerError("tech.checkout", error);
    redirect(
      `/tech?error=${encodeURIComponent(
        "That asset is not available to check out.",
      )}`,
    );
  }

  revalidatePath("/tech");
  redirect("/tech");
}

export async function checkinAsset(formData: FormData) {
  const supabase = await createServerClient();
  const checkoutId = formData.get("checkout_id")?.toString().trim();
  const condition = formData.get("condition")?.toString() as Condition;
  const notes = formData.get("notes")?.toString().trim() || null;

  if (!checkoutId || !CONDITIONS.includes(condition)) {
    redirect(`/tech?error=${encodeURIComponent("Pick a condition first.")}`);
  }

  const { error } = await supabase.rpc("checkin_asset", {
    p_checkout: checkoutId,
    p_condition: condition,
    p_notes: notes,
  });
  if (error) {
    logServerError("tech.checkin", error);
    redirect(
      `/tech?error=${encodeURIComponent(
        "Could not check that asset back in — it may already be in.",
      )}`,
    );
  }

  revalidatePath("/tech");
  redirect("/tech");
}
