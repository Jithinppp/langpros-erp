"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { getDisabledFeatures } from "@/lib/features.server";
import { isTech } from "@/lib/roles";
import { logServerError } from "@/lib/errors";

export type GearRequestState = { error?: string; receipt?: string } | undefined;

function rpcMessage(error: { message?: string } | null): string {
  const message = error?.message ?? "";
  const known = [
    "Gear proposals are turned off",
    "not assigned",
    "completed or cancelled",
    "Pick exactly",
    "Quantity must",
    "Note is too long",
    "was not found",
    "Only pending",
    "Not authenticated",
  ];
  return known.some((part) => message.includes(part)) || (message && message.length < 160)
    ? message
    : "Could not save that gear request.";
}

async function proposalAccess(): Promise<
  { error: string } | { profileId: string }
> {
  const profile = await getProfile();
  if (!profile || !isTech(profile.role)) {
    return { error: "Only technicians can propose gear." };
  }
  const disabled = await getDisabledFeatures(profile.role);
  if (disabled.includes("gear_proposals")) {
    return { error: "Gear proposals are turned off for technicians." };
  }
  return { profileId: profile.id };
}

function parseTarget(formData: FormData): {
  asset: string | null;
  model: string | null;
  kase: string | null;
  kit: string | null;
  error?: string;
} {
  const kind = formData.get("kind")?.toString().trim();
  const id = formData.get("target_id")?.toString().trim();
  if (!id || !kind) return { asset: null, model: null, kase: null, kit: null, error: "Pick a gear item first." };
  switch (kind) {
    case "asset":
      return { asset: id, model: null, kase: null, kit: null };
    case "model":
      return { asset: null, model: id, kase: null, kit: null };
    case "case":
      return { asset: null, model: null, kase: id, kit: null };
    case "kit":
      return { asset: null, model: null, kase: null, kit: id };
    default:
      return { asset: null, model: null, kase: null, kit: null, error: "That gear type cannot be requested." };
  }
}

function parseQuantity(formData: FormData): { quantity: number; error?: string } {
  const raw = formData.get("quantity")?.toString().trim() ?? "1";
  const quantity = Number(raw);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
    return { quantity: 0, error: "Quantity must be a whole number between 1 and 10000." };
  }
  return { quantity };
}

function parseNotes(formData: FormData): string | null {
  const raw = formData.get("notes")?.toString().trim();
  return raw ? raw.slice(0, 200) : null;
}

function revalidateProject(projectId: string | null) {
  if (!projectId) return;
  revalidatePath(`/tech/projects/${projectId}`);
  revalidatePath(`/pm/projects/${projectId}`);
  revalidatePath(`/pm-inv/projects/${projectId}`);
}

export async function createGearProposal(
  _prev: GearRequestState,
  formData: FormData,
): Promise<GearRequestState> {
  const access = await proposalAccess();
  if ("error" in access) return { error: access.error };
  const projectId = formData.get("project_id")?.toString().trim() || null;
  if (!projectId) return { error: "Missing project." };
  const target = parseTarget(formData);
  if (target.error) return { error: target.error };
  const qty = parseQuantity(formData);
  if (qty.error) return { error: qty.error };

  const supabase = await createServerClient();
  const { error } = await supabase.rpc("create_gear_request", {
    p_project: projectId,
    p_asset: target.asset,
    p_model: target.model,
    p_case: target.kase,
    p_kit: target.kit,
    p_quantity: qty.quantity,
    p_notes: parseNotes(formData),
  });
  if (error) {
    logServerError("tech.gearRequest.create", error);
    return { error: rpcMessage(error) };
  }
  revalidateProject(projectId);
  return { receipt: "Gear request sent to the project manager" };
}

export async function updateGearProposal(
  _prev: GearRequestState,
  formData: FormData,
): Promise<GearRequestState> {
  const access = await proposalAccess();
  if ("error" in access) return { error: access.error };
  const requestId = formData.get("request_id")?.toString().trim();
  const projectId = formData.get("project_id")?.toString().trim() || null;
  if (!requestId) return { error: "Missing gear request." };
  const target = parseTarget(formData);
  if (target.error) return { error: target.error };
  const qty = parseQuantity(formData);
  if (qty.error) return { error: qty.error };

  const supabase = await createServerClient();
  const { error } = await supabase.rpc("update_gear_request", {
    p_request: requestId,
    p_asset: target.asset,
    p_model: target.model,
    p_case: target.kase,
    p_kit: target.kit,
    p_quantity: qty.quantity,
    p_notes: parseNotes(formData),
  });
  if (error) {
    logServerError("tech.gearRequest.update", error);
    return { error: rpcMessage(error) };
  }
  revalidateProject(projectId);
  return { receipt: "Gear request updated" };
}

export async function withdrawGearProposal(
  _prev: GearRequestState,
  formData: FormData,
): Promise<GearRequestState> {
  const profile = await getProfile();
  if (!profile || !isTech(profile.role)) {
    return { error: "Only technicians can withdraw gear requests." };
  }
  const requestId = formData.get("request_id")?.toString().trim();
  const projectId = formData.get("project_id")?.toString().trim() || null;
  if (!requestId) return { error: "Missing gear request." };

  const supabase = await createServerClient();
  const { error } = await supabase.rpc("withdraw_gear_request", {
    p_request: requestId,
  });
  if (error) {
    logServerError("tech.gearRequest.withdraw", error);
    return { error: rpcMessage(error) };
  }
  revalidateProject(projectId);
  return { receipt: "Gear request withdrawn" };
}
