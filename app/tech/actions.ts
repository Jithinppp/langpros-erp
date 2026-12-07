"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { exactLike } from "@/lib/validate";
import { logServerError } from "@/lib/errors";

// The database functions raise readable errors; anything unexpected gets a
// generic banner while the raw message lands in the server log.
function rpcMessage(error: { message: string }): string {
  const known = [
    "Only technicians",
    "not assigned",
    "completed or cancelled",
    "not available",
    "no units available",
    "no units left",
    "Checkout not found",
    "Not your checkout",
    "must be between",
    "not found or already",
    "already confirmed out",
    "gear list",
    "exceeds the",
  ];
  return known.some((part) => error.message.includes(part))
    ? error.message
    : "That did not work — try again.";
}

// ---- project scanning (the assigned crew) ----

export async function techCheckoutAsset(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const assetId = formData.get("asset_id")?.toString().trim();
  const notes = formData.get("notes")?.toString().trim() || null;
  if (!assetId) {
    redirect(`${back}?error=${encodeURIComponent("Missing item.")}`);
  }

  // Condition is not asked of the tech; the database records 'good' unless
  // INV grades it during maintenance.
  const { error } = await supabase.rpc("checkout_asset", {
    p_asset: assetId,
    p_condition: "good",
    p_notes: notes,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.projectCheckout", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent("Checked out")}`);
}

export async function techCheckinAsset(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const checkoutId = formData.get("checkout_id")?.toString().trim();
  const notes = formData.get("notes")?.toString().trim() || null;
  if (!checkoutId) {
    redirect(`${back}?error=${encodeURIComponent("Missing checkout.")}`);
  }

  const { error } = await supabase.rpc("checkin_asset", {
    p_checkout: checkoutId,
    p_condition: "good",
    p_notes: notes,
  });
  if (error) {
    logServerError("tech.projectCheckin", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent("Checked in")}`);
}

// The scan bar: one tag, one button, the right direction. An open checkout
// on this project checks the item back in; otherwise the item must be on
// the project's gear list to check out — the plan is the only door.
export async function techScanAsset(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;
  const tag = formData.get("tag")?.toString().trim() ?? "";
  if (!tag) {
    redirect(`${back}?error=${encodeURIComponent("Scan or type an item tag.")}`);
  }

  const { data: asset } = await supabase
    .from("assets")
    .select("id, asset_tag")
    .ilike("asset_tag", exactLike(tag))
    .is("deleted_at", null)
    .maybeSingle();
  if (!asset) {
    redirect(
      `${back}?error=${encodeURIComponent(`No item with the tag ${tag}.`)}`,
    );
  }

  const { data: open } = await supabase
    .from("checkouts")
    .select("id")
    .eq("project_id", projectId)
    .eq("asset_id", asset.id)
    .is("checked_in_at", null)
    .maybeSingle();
  if (open) {
    const { error } = await supabase.rpc("checkin_asset", {
      p_checkout: open.id,
      p_condition: "good",
      p_notes: null,
    });
    if (error) {
      logServerError("tech.scanCheckin", error);
      redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
    }
    revalidatePath(back);
    redirect(
      `${back}?ok=${encodeURIComponent(`Checked in ${asset.asset_tag}`)}`,
    );
  }

  const { data: planned } = await supabase
    .from("project_items")
    .select("id")
    .eq("project_id", projectId)
    .eq("asset_id", asset.id)
    .maybeSingle();
  if (!planned) {
    redirect(
      `${back}?error=${encodeURIComponent(
        `${asset.asset_tag} is not on this project's gear list.`,
      )}`,
    );
  }

  const { error } = await supabase.rpc("checkout_asset", {
    p_asset: asset.id,
    p_condition: "good",
    p_notes: null,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.scanCheckout", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(
    `${back}?ok=${encodeURIComponent(`Checked out ${asset.asset_tag}`)}`,
  );
}

export async function techCheckoutCase(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const caseId = formData.get("case_id")?.toString().trim();
  if (!caseId) {
    redirect(`${back}?error=${encodeURIComponent("Pick a case first.")}`);
  }

  const { data: count, error } = await supabase.rpc("checkout_case", {
    p_case: caseId,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.caseCheckout", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  const units = count ?? 0;
  redirect(
    `${back}?ok=${encodeURIComponent(
      `Checked out ${units} ${units === 1 ? "unit" : "units"} from the case`,
    )}`,
  );
}

export async function techCheckinCase(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const caseId = formData.get("case_id")?.toString().trim();
  if (!caseId) {
    redirect(`${back}?error=${encodeURIComponent("Pick a case first.")}`);
  }

  const { error } = await supabase.rpc("checkin_case", {
    p_case: caseId,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.caseCheckin", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent("Case checked in")}`);
}

export async function confirmCountOut(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const modelId = formData.get("model_id")?.toString().trim() || null;
  const assetId = formData.get("asset_id")?.toString().trim() || null;
  const qty = Number(formData.get("qty") ?? 1);
  if (Boolean(modelId) === Boolean(assetId) || !Number.isInteger(qty) || qty < 1) {
    redirect(`${back}?error=${encodeURIComponent("Pick a count to confirm.")}`);
  }

  const { error } = await supabase.rpc("confirm_count_out", {
    p_project: projectId,
    p_model: modelId,
    p_asset: assetId,
    p_qty: qty,
  });
  if (error) {
    logServerError("tech.confirmCountOut", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent(`Confirmed ${qty} out`)}`);
}

export async function confirmCountIn(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const checkoutId = formData.get("checkout_id")?.toString().trim();
  const qtyIn = Number(formData.get("qty_in") ?? 1);
  if (!checkoutId || !Number.isInteger(qtyIn) || qtyIn < 1) {
    redirect(`${back}?error=${encodeURIComponent("Enter how many came back.")}`);
  }

  const { error } = await supabase.rpc("confirm_count_in", {
    p_checkout: checkoutId,
    p_qty_in: qtyIn,
  });
  if (error) {
    logServerError("tech.confirmCountIn", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent(`Confirmed ${qtyIn} in`)}`);
}
