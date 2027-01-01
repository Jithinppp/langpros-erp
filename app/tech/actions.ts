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
    "already returned",
    "already checked in",
    "Kit not found",
    "kit has no assets",
    "kit still has assets",
    "kit was already returned",
    "not on this project",
    "not available for checkout",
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

export async function techCheckoutKit(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;
  const kitId = formData.get("kit_id")?.toString().trim();
  if (!kitId) {
    redirect(`${back}?error=${encodeURIComponent("Pick a kit first.")}`);
  }

  const { data: count, error } = await supabase.rpc("checkout_kit", {
    p_kit: kitId,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.kitCheckout", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  const assets = Number(count ?? 0);
  redirect(
    `${back}?ok=${encodeURIComponent(
      `Checked out ${assets} ${assets === 1 ? "asset" : "assets"} from the kit`,
    )}`,
  );
}

export async function techCheckinKit(formData: FormData) {
  const supabase = await createServerClient();
  const projectId = formData.get("project_id")?.toString().trim() ?? "";
  const back = `/tech/projects/${projectId}`;
  const kitId = formData.get("kit_id")?.toString().trim();
  if (!kitId) {
    redirect(`${back}?error=${encodeURIComponent("Pick a kit first.")}`);
  }

  const { data: count, error } = await supabase.rpc("checkin_kit", {
    p_kit: kitId,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.kitCheckin", error);
    redirect(`${back}?error=${encodeURIComponent(rpcMessage(error))}`);
  }

  revalidatePath(back);
  const assets = Number(count ?? 0);
  redirect(
    `${back}?ok=${encodeURIComponent(
      `Checked in ${assets} ${assets === 1 ? "asset" : "assets"} from the kit`,
    )}`,
  );
}

// ---- project scan console (web) ----

export type TechScanOutcome = {
  ok: boolean;
  action: "checked_in" | "checked_out" | "lookup" | "error";
  kind: "asset" | "case" | "kit" | "unit" | "unknown";
  code: string;
  title: string;
  message: string;
  assetId?: string;
  caseId?: string;
  kitId?: string;
  unitId?: string;
};

export type TechPendingScan = {
  action: "checked_in" | "checked_out";
  kind: "asset" | "case" | "kit";
  code: string;
  title: string;
  detail: string;
  assetId?: string;
  caseId?: string;
  kitId?: string;
  checkoutId?: string;
  unitCount?: number;
  memberCount?: number;
  members?: string[];
};

export type TechPrepareScanResult =
  | { ok: true; pending: TechPendingScan }
  | { ok: false; outcome: TechScanOutcome };

function scanFailure(code: string, message: string): TechScanOutcome {
  return {
    ok: false,
    action: "error",
    kind: "unknown",
    code,
    title: "Scan not accepted",
    message,
  };
}

export async function prepareTechScan(
  projectId: string,
  rawCode: string,
): Promise<TechPrepareScanResult> {
  const code = rawCode.trim();
  if (!code) return { ok: false, outcome: scanFailure("", "Scan or type a code first.") };
  const supabase = await createServerClient();

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) {
    return { ok: false, outcome: scanFailure(code, "That project was not found.") };
  }
  if (project.status === "completed" || project.status === "cancelled") {
    return {
      ok: false,
      outcome: scanFailure(code, "That project is completed or cancelled."),
    };
  }

  const { data: asset } = await supabase
    .from("assets")
    .select("id, asset_tag, name")
    .ilike("asset_tag", exactLike(code))
    .is("deleted_at", null)
    .maybeSingle();
  if (asset) {
    const assetId = asset.id as string;
    const assetCode = asset.asset_tag ?? code;
    const label = [asset.asset_tag, asset.name].filter(Boolean).join(" · ");

    const { data: open } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .eq("asset_id", assetId)
      .is("checked_in_at", null)
      .maybeSingle();
    if (open) {
      return {
        ok: true,
        pending: {
          action: "checked_in",
          kind: "asset",
          code: assetCode,
          title: label || assetCode,
          detail: "Open checkout on this project",
          assetId,
          checkoutId: open.id as string,
        },
      };
    }

    const { data: returned } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .eq("asset_id", assetId)
      .not("checked_in_at", "is", null)
      .limit(1)
      .maybeSingle();
    if (returned) {
      return {
        ok: false,
        outcome: scanFailure(assetCode, `${assetCode} was already checked in on this project.`),
      };
    }

    const { data: planned } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("asset_id", assetId)
      .maybeSingle();
    if (!planned) {
      return {
        ok: false,
        outcome: scanFailure(assetCode, `${assetCode} is not on this project's gear list.`),
      };
    }

    return {
      ok: true,
      pending: {
        action: "checked_out",
        kind: "asset",
        code: assetCode,
        title: label || assetCode,
        detail: "Planned on this project's gear list",
        assetId,
      },
    };
  }

  const { data: kit } = await supabase
    .from("kits")
    .select("id, code, name")
    .ilike("code", exactLike(code))
    .maybeSingle();
  if (kit) {
    const kitId = kit.id as string;
    const kitCode = kit.code ?? code;
    const kitTitle = kit.name ?? kitCode;
    const { data: memberRows } = await supabase
      .from("project_items")
      .select(
        "asset_id, assets(id, asset_tag, name, status, deleted_at, models(name, make))",
      )
      .eq("project_id", projectId)
      .eq("kit_id", kitId)
      .not("asset_id", "is", null);
    const members = ((memberRows ?? []) as unknown as {
      asset_id: string | null;
      assets: {
        id: string;
        asset_tag: string | null;
        name: string | null;
        status: string | null;
        deleted_at: string | null;
        models: { name: string | null; make: string | null } | null;
      } | null;
    }[])
      .filter((row) => Boolean(row.asset_id))
      .map((row) => {
        const asset = row.assets;
        const assetId = (row.asset_id ?? asset?.id) as string;
        return {
          id: assetId,
          label:
            [
              asset?.asset_tag,
              asset?.name ?? asset?.models?.name,
            ]
              .filter(Boolean)
              .join(" · ") || "Asset",
          status: asset?.status ?? "available",
          deletedAt: asset?.deleted_at ?? null,
        };
      });
    if (members.length === 0) {
      return {
        ok: false,
        outcome: scanFailure(
          kitCode,
          `${kitCode} is not on this project's gear list.`,
        ),
      };
    }
    const assetIds = members.map((member) => member.id);
    const { data: openRows } = await supabase
      .from("checkouts")
      .select("id, asset_id")
      .eq("project_id", projectId)
      .in("asset_id", assetIds)
      .is("checked_in_at", null);
    const openIds = new Set(
      ((openRows ?? []) as { asset_id: string | null }[])
        .map((row) => row.asset_id)
        .filter(Boolean) as string[],
    );
    if (openIds.size > 0) {
      const affected = members.filter((member) => openIds.has(member.id));
      return {
        ok: true,
        pending: {
          action: "checked_in",
          kind: "kit",
          code: kitCode,
          title: kitTitle,
          detail: `${affected.length} of ${members.length} ${
            members.length === 1 ? "asset" : "assets"
          } out`,
          kitId,
          memberCount: members.length,
          members: affected.map((member) => member.label),
        },
      };
    }
    const { data: returnedRows } = await supabase
      .from("checkouts")
      .select("id, asset_id")
      .eq("project_id", projectId)
      .in("asset_id", assetIds)
      .not("checked_in_at", "is", null);
    const returnedIds = new Set(
      ((returnedRows ?? []) as { asset_id: string | null }[])
        .map((row) => row.asset_id)
        .filter(Boolean) as string[],
    );
    const remaining = members.filter((member) => !returnedIds.has(member.id));
    if (remaining.length === 0) {
      return {
        ok: false,
        outcome: scanFailure(
          kitCode,
          `${kitCode} was already checked in on this project.`,
        ),
      };
    }
    const unavailable = remaining.find(
      (member) => member.deletedAt || member.status !== "available",
    );
    if (unavailable) {
      return {
        ok: false,
        outcome: scanFailure(
          kitCode,
          `${unavailable.label} is not available for checkout.`,
        ),
      };
    }
    return {
      ok: true,
      pending: {
        action: "checked_out",
        kind: "kit",
        code: kitCode,
        title: kitTitle,
        detail:
          remaining.length === members.length
            ? `${remaining.length} ${
                remaining.length === 1 ? "asset" : "assets"
              } planned out`
            : `${remaining.length} of ${members.length} assets planned out`,
        kitId,
        memberCount: members.length,
        members: remaining.map((member) => member.label),
      },
    };
  }

  const { data: unitCase } = await supabase
    .from("unit_cases")
    .select("id, code, name")
    .ilike("code", exactLike(code))
    .is("deleted_at", null)
    .maybeSingle();
  if (unitCase) {
    const caseId = unitCase.id as string;
    const label = [unitCase.code, unitCase.name].filter(Boolean).join(" · ");
    const { data: caseUnits } = await supabase
      .from("numbered_units")
      .select("id")
      .eq("case_id", caseId)
      .is("deleted_at", null);
    const unitIds = (caseUnits ?? []).map((unit) => unit.id as string);
    if (unitIds.length === 0) {
      return {
        ok: false,
        outcome: scanFailure(unitCase.code, `${unitCase.code} has no units inside.`),
      };
    }

    const { data: openUnits } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .in("unit_id", unitIds)
      .is("checked_in_at", null)
      .limit(1);
    if ((openUnits ?? []).length > 0) {
      return {
        ok: true,
        pending: {
          action: "checked_in",
          kind: "case",
          code: unitCase.code,
          title: label || unitCase.code,
          detail: `${unitIds.length} ${unitIds.length === 1 ? "unit" : "units"} in this case`,
          caseId,
          unitCount: unitIds.length,
        },
      };
    }

    const { data: returnedUnits } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .in("unit_id", unitIds)
      .not("checked_in_at", "is", null)
      .limit(1);
    if ((returnedUnits ?? []).length > 0) {
      return {
        ok: false,
        outcome: scanFailure(unitCase.code, `${unitCase.code} was already checked in on this project.`),
      };
    }

    return {
      ok: true,
      pending: {
        action: "checked_out",
        kind: "case",
        code: unitCase.code,
        title: label || unitCase.code,
        detail: `${unitIds.length} ${unitIds.length === 1 ? "unit" : "units"} planned out`,
        caseId,
        unitCount: unitIds.length,
      },
    };
  }

  return {
    ok: false,
    outcome: scanFailure(
      code,
      `No asset, flight case or kit matches ${code}.`,
    ),
  };
}

export async function commitTechScan(
  projectId: string,
  pending: TechPendingScan,
): Promise<TechScanOutcome> {
  const supabase = await createServerClient();

  if (pending.kind === "asset") {
    if (!pending.assetId) {
      return scanFailure(pending.code, "Asset is missing from this scan.");
    }
    if (pending.action === "checked_in") {
      if (!pending.checkoutId) {
        return scanFailure(pending.code, "Open checkout not found.");
      }
      const { error } = await supabase.rpc("checkin_asset", {
        p_checkout: pending.checkoutId,
        p_condition: "good",
        p_notes: null,
      });
      if (error) {
        logServerError("tech.scanCheckin", error);
        return {
          ok: false,
          action: "error",
          kind: "asset",
          code: pending.code,
          title: "Check-in failed",
          message: rpcMessage(error),
          assetId: pending.assetId,
        };
      }
      revalidatePath(`/tech/projects/${projectId}`);
      return {
        ok: true,
        action: "checked_in",
        kind: "asset",
        code: pending.code,
        title: `Checked in ${pending.code}`,
        message: pending.title,
        assetId: pending.assetId,
      };
    }

    const { error } = await supabase.rpc("checkout_asset", {
      p_asset: pending.assetId,
      p_condition: "good",
      p_notes: null,
      p_project: projectId,
    });
    if (error) {
      logServerError("tech.scanCheckout", error);
      return {
        ok: false,
        action: "error",
        kind: "asset",
        code: pending.code,
        title: "Check-out failed",
        message: rpcMessage(error),
        assetId: pending.assetId,
      };
    }
    revalidatePath(`/tech/projects/${projectId}`);
    return {
      ok: true,
      action: "checked_out",
      kind: "asset",
      code: pending.code,
      title: `Checked out ${pending.code}`,
      message: pending.title,
      assetId: pending.assetId,
    };
  }

  if (pending.kind === "kit") {
    if (!pending.kitId) {
      return scanFailure(pending.code, "Kit is missing from this scan.");
    }
    if (pending.action === "checked_in") {
      const { data: count, error } = await supabase.rpc("checkin_kit", {
        p_kit: pending.kitId,
        p_project: projectId,
      });
      if (error) {
        logServerError("tech.kitCheckin", error);
        return {
          ok: false,
          action: "error",
          kind: "kit",
          code: pending.code,
          title: "Kit check-in failed",
          message: rpcMessage(error),
          kitId: pending.kitId,
        };
      }
      const members = Number(count ?? pending.memberCount ?? 0);
      revalidatePath(`/tech/projects/${projectId}`);
      return {
        ok: true,
        action: "checked_in",
        kind: "kit",
        code: pending.code,
        title: `Checked in kit ${pending.code}`,
        message: `${members} ${members === 1 ? "asset" : "assets"} returned · ${pending.title}`,
        kitId: pending.kitId,
      };
    }
    const { data: checkedOutCount, error } = await supabase.rpc("checkout_kit", {
      p_kit: pending.kitId,
      p_project: projectId,
    });
    if (error) {
      logServerError("tech.kitCheckout", error);
      return {
        ok: false,
        action: "error",
        kind: "kit",
        code: pending.code,
        title: "Kit check-out failed",
        message: rpcMessage(error),
        kitId: pending.kitId,
      };
    }
    const members = Number(checkedOutCount ?? pending.memberCount ?? 0);
    revalidatePath(`/tech/projects/${projectId}`);
    return {
      ok: true,
      action: "checked_out",
      kind: "kit",
      code: pending.code,
      title: `Checked out kit ${pending.code}`,
      message: `${members} ${members === 1 ? "asset" : "assets"} planned out · ${pending.title}`,
      kitId: pending.kitId,
    };
  }

  if (!pending.caseId) {
    return scanFailure(pending.code, "Flight case is missing from this scan.");
  }
  if (pending.action === "checked_in") {
    const { data: count, error } = await supabase.rpc("checkin_case", {
      p_case: pending.caseId,
      p_project: projectId,
    });
    if (error) {
      logServerError("tech.caseCheckin", error);
      return {
        ok: false,
        action: "error",
        kind: "case",
        code: pending.code,
        title: "Case check-in failed",
        message: rpcMessage(error),
        caseId: pending.caseId,
      };
    }
    const units = Number(count ?? pending.unitCount ?? 0);
    revalidatePath(`/tech/projects/${projectId}`);
    return {
      ok: true,
      action: "checked_in",
      kind: "case",
      code: pending.code,
      title: `Checked in case ${pending.code}`,
      message: `${units} ${units === 1 ? "unit" : "units"} returned · ${pending.title}`,
      caseId: pending.caseId,
    };
  }

  const { data: checkedOutCount, error } = await supabase.rpc("checkout_case", {
    p_case: pending.caseId,
    p_project: projectId,
  });
  if (error) {
    logServerError("tech.caseCheckout", error);
    return {
      ok: false,
      action: "error",
      kind: "case",
      code: pending.code,
      title: "Case check-out failed",
      message: rpcMessage(error),
      caseId: pending.caseId,
    };
  }
  const units = Number(checkedOutCount ?? pending.unitCount ?? 0);
  revalidatePath(`/tech/projects/${projectId}`);
  return {
    ok: true,
    action: "checked_out",
    kind: "case",
    code: pending.code,
    title: `Checked out case ${pending.code}`,
    message: `${units} ${units === 1 ? "unit" : "units"} planned out · ${pending.title}`,
    caseId: pending.caseId,
  };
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
