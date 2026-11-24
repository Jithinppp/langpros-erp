"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/errors";
import type { Condition } from "@/lib/types";

const CONDITIONS: Condition[] = ["excellent", "good", "fair", "poor"];

// The database functions raise readable errors; anything unexpected gets a
// generic banner while the raw message lands in the server log.
function rpcMessage(error: { message: string }): string {
  const known = [
    "Only technicians",
    "not assigned",
    "completed or cancelled",
    "not available",
    "no units available",
    "Checkout not found",
    "Not your checkout",
    "must be between",
    "not found or already",
    "already confirmed out",
  ];
  return known.some((part) => error.message.includes(part))
    ? error.message
    : "That did not work — try again.";
}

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
  redirect(`/tech?ok=${encodeURIComponent("Checked out")}`);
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
  redirect(`/tech?ok=${encodeURIComponent("Checked in")}`);
}

// ---- project scanning (the assigned crew) ----

export async function techCheckoutAsset(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const assetId = formData.get("asset_id")?.toString().trim();
  const condition = formData.get("condition")?.toString() as Condition;
  const notes = formData.get("notes")?.toString().trim() || null;
  if (!assetId || !CONDITIONS.includes(condition)) {
    redirect(`${back}?error=${encodeURIComponent("Pick a condition first.")}`);
  }

  const { error } = await supabase.rpc("checkout_asset", {
    p_asset: assetId,
    p_condition: condition,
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
  const condition = formData.get("condition")?.toString() as Condition;
  const notes = formData.get("notes")?.toString().trim() || null;
  if (!checkoutId || !CONDITIONS.includes(condition)) {
    redirect(`${back}?error=${encodeURIComponent("Pick a condition first.")}`);
  }

  const { error } = await supabase.rpc("checkin_asset", {
    p_checkout: checkoutId,
    p_condition: condition,
    p_notes: notes,
  });
  if (error) {
    logServerError("tech.projectCheckin", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent("Checked in")}`);
}

export async function techCheckoutCase(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;

  const caseId = formData.get("case_id")?.toString().trim();
  if (!caseId) {
    redirect(`${back}?error=${encodeURIComponent("Pick a case first.")}`);
  }

  const { error } = await supabase.rpc("checkout_case", {
    p_case: caseId,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.caseCheckout", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent("Case checked out")}`);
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
