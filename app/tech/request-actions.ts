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
    "already requested",
    "already on this project",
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

type ParsedTarget = {
  asset: string | null;
  model: string | null;
  serialized_model: string | null;
  kase: string | null;
  kit: string | null;
  subrent: boolean;
  supplier: string | null;
  error?: string;
};

function parseTarget(formData: FormData): ParsedTarget {
  const empty: ParsedTarget = {
    asset: null,
    model: null,
    serialized_model: null,
    kase: null,
    kit: null,
    subrent: false,
    supplier: null,
  };
  const kind = formData.get("kind")?.toString().trim();
  const id = formData.get("target_id")?.toString().trim();
  if (!id || !kind) return { ...empty, error: "Pick a gear item first." };
  switch (kind) {
    case "asset":
      return { ...empty, asset: id };
    case "model":
      return { ...empty, model: id };
    case "serialized_model":
      return { ...empty, serialized_model: id };
    case "case":
      return { ...empty, kase: id };
    case "kit":
      return { ...empty, kit: id };
    case "subrent":
      return {
        ...empty,
        model: id,
        subrent: true,
        supplier: formData.get("supplier_id")?.toString().trim() || null,
      };
    default:
      return { ...empty, error: "That gear type cannot be requested." };
  }
}

async function resolveTarget(
  formData: FormData,
  supabase: Awaited<ReturnType<typeof createServerClient>>,
): Promise<ParsedTarget> {
  const subrentItemId = formData.get("subrent_item_id")?.toString().trim();
  if (subrentItemId) {
    const { data } = await supabase
      .from("subrent_inventory")
      .select("model_id, supplier_id")
      .eq("id", subrentItemId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!data?.model_id) {
      return {
        asset: null,
        model: null,
        serialized_model: null,
        kase: null,
        kit: null,
        subrent: false,
        supplier: null,
        error: "That sub-rented item was not found.",
      };
    }
    return {
      asset: null,
      model: data.model_id as string,
      serialized_model: null,
      kase: null,
      kit: null,
      subrent: true,
      supplier: (data.supplier_id as string | null) ?? null,
    };
  }
  return parseTarget(formData);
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
  const supabase = await createServerClient();
  const target = await resolveTarget(formData, supabase);
  if (target.error) return { error: target.error };
  const qty = parseQuantity(formData);
  if (qty.error) return { error: qty.error };

  const { error } = await supabase.rpc("create_gear_request", {
    p_project: projectId,
    p_asset: target.asset,
    p_model: target.model,
    p_serialized_model: target.serialized_model,
    p_case: target.kase,
    p_kit: target.kit,
    p_subrent: target.subrent,
    p_supplier: target.supplier,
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
  const supabase = await createServerClient();
  const target = await resolveTarget(formData, supabase);
  if (target.error) return { error: target.error };
  const qty = parseQuantity(formData);
  if (qty.error) return { error: qty.error };

  const { error } = await supabase.rpc("update_gear_request", {
    p_request: requestId,
    p_asset: target.asset,
    p_model: target.model,
    p_serialized_model: target.serialized_model,
    p_case: target.kase,
    p_kit: target.kit,
    p_subrent: target.subrent,
    p_supplier: target.supplier,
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

export async function createGearProposals(
  _prev: GearRequestState,
  formData: FormData,
): Promise<GearRequestState> {
  const access = await proposalAccess();
  if ("error" in access) return { error: access.error };
  const projectId = formData.get("project_id")?.toString().trim();
  if (!projectId) return { error: "Missing project." };
  let items: {
    asset_id?: string;
    model_id?: string;
    serialized_model_id?: string;
    case_id?: string;
    kit_id?: string;
    quantity?: number;
  }[] = [];
  try {
    items = JSON.parse(formData.get("items")?.toString() ?? "[]");
  } catch {
    items = [];
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "Select at least one gear item to request." };
  }
  const supabase = await createServerClient();
  let sent = 0;
  let firstError: string | null = null;
  for (const item of items.slice(0, 100)) {
    const isSerializedModel = Boolean(item.serialized_model_id);
    const target: ParsedTarget = {
      asset: item.asset_id ? String(item.asset_id) : null,
      model: item.model_id && !isSerializedModel ? String(item.model_id) : null,
      serialized_model: isSerializedModel ? String(item.serialized_model_id) : null,
      kase: item.case_id ? String(item.case_id) : null,
      kit: item.kit_id ? String(item.kit_id) : null,
      subrent: false,
      supplier: null,
    };
    if (
      [target.asset, target.model, target.serialized_model, target.kase, target.kit].filter(
        Boolean,
      ).length !== 1
    ) {
      firstError ??= "One request had no gear item.";
      continue;
    }
    const rawQty = Number(item.quantity);
    const qty = Number.isFinite(rawQty) && rawQty >= 1 ? Math.floor(rawQty) : 1;
    const { error } = await supabase.rpc("create_gear_request", {
      p_project: projectId,
      p_asset: target.asset,
      p_model: target.model,
      p_serialized_model: target.serialized_model,
      p_case: target.kase,
      p_kit: target.kit,
      p_subrent: false,
      p_supplier: null,
      p_quantity: qty,
      p_notes: null,
    });
    if (error) {
      logServerError("tech.gearRequest.createMany", error);
      firstError ??= rpcMessage(error);
    } else {
      sent += 1;
    }
  }
  if (sent === 0) {
    return { error: firstError ?? "Could not send those gear requests." };
  }
  revalidateProject(projectId);
  return {
    receipt: `${sent} gear request${sent === 1 ? "" : "s"} sent`,
    error: firstError ? `${items.length - sent} could not be sent — ${firstError}` : undefined,
  };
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
