import { exactLike, rpcMessage, supabase } from "./supabase";

export type ScanOutcome = {
  ok: boolean;
  action: "checked_in" | "checked_out" | "lookup" | "error";
  kind: "asset" | "case" | "unit" | "unknown";
  code: string;
  title: string;
  message: string;
  assetId?: string;
  caseId?: string;
  unitId?: string;
};

export function normalizeScannedCode(raw: string): string {
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    return last ? decodeURIComponent(last) : trimmed;
  } catch {
    return trimmed;
  }
}

function failure(code: string, message: string): ScanOutcome {
  return {
    ok: false,
    action: "error",
    kind: "unknown",
    code,
    title: "Scan not accepted",
    message,
  };
}

export type PendingScan = {
  action: "checked_in" | "checked_out";
  kind: "asset" | "case";
  code: string;
  title: string;
  detail: string;
  assetId?: string;
  caseId?: string;
  checkoutId?: string;
  unitCount?: number;
};

export type PrepareScanResult =
  | { ok: true; pending: PendingScan }
  | { ok: false; outcome: ScanOutcome };

// Mirrors the web tech scan console: an open checkout on this project checks
// an asset back in; otherwise a planned asset checks out. Flight-case codes do
// the same for every numbered unit inside the case. This first resolves what
// the scan will do so the app can ask for confirmation before moving gear.
export async function prepareProjectScan(
  projectId: string,
  rawCode: string,
): Promise<PrepareScanResult> {
  const code = normalizeScannedCode(rawCode);
  if (!code) return { ok: false, outcome: failure("", "Scan or type a code first.") };

  const { data: asset } = await supabase
    .from("assets")
    .select("id, asset_tag, name, status")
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
        outcome: failure(
          assetCode,
          `${assetCode} was already checked in on this project.`,
        ),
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
        outcome: failure(
          assetCode,
          `${assetCode} is not on this project's gear list.`,
        ),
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
        outcome: failure(unitCase.code, `${unitCase.code} has no units inside.`),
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
        outcome: failure(
          unitCase.code,
          `${unitCase.code} was already checked in on this project.`,
        ),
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

  const { data: unit } = await supabase
    .from("numbered_units")
    .select("id, code, status, unit_cases(code)")
    .ilike("code", exactLike(code))
    .is("deleted_at", null)
    .maybeSingle();
  if (unit) {
    const caseCode = (unit.unit_cases as unknown as { code: string } | null)?.code;
    return {
      ok: false,
      outcome: failure(
        unit.code,
        caseCode
          ? `Unit ${unit.code} is in flight case ${caseCode} — scan the case code to move its units.`
          : `Unit ${unit.code} is not linked to a flight case. Scan an asset tag or case code.`,
      ),
    };
  }

  return {
    ok: false,
    outcome: failure(code, `No asset, flight case or numbered unit matches ${code}.`),
  };
}

export async function commitProjectScan(
  projectId: string,
  pending: PendingScan,
): Promise<ScanOutcome> {
  if (pending.kind === "asset") {
    if (!pending.assetId) {
      return failure(pending.code, "Asset is missing from this scan.");
    }
    if (pending.action === "checked_in") {
      if (!pending.checkoutId) {
        return failure(pending.code, "Open checkout not found.");
      }
      const { error } = await supabase.rpc("checkin_asset", {
        p_checkout: pending.checkoutId,
        p_condition: "good",
        p_notes: null,
      });
      if (error) {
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

  if (!pending.caseId) {
    return failure(pending.code, "Flight case is missing from this scan.");
  }
  if (pending.action === "checked_in") {
    const { data: count, error } = await supabase.rpc("checkin_case", {
      p_case: pending.caseId,
      p_project: projectId,
    });
    if (error) {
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

export async function lookupCode(rawCode: string): Promise<ScanOutcome> {
  const code = normalizeScannedCode(rawCode);
  if (!code) return failure("", "Scan or type a code first.");

  const [{ data: asset }, { data: unitCase }, { data: unit }] = await Promise.all([
    supabase
      .from("assets")
      .select("id, asset_tag, name, kind, status, models(name, make), locations(name)")
      .ilike("asset_tag", exactLike(code))
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("unit_cases")
      .select("id, code, name, locations(name)")
      .ilike("code", exactLike(code))
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("numbered_units")
      .select("id, code, serial_number, status, models(name, make), unit_cases(code, name)")
      .ilike("code", exactLike(code))
      .is("deleted_at", null)
      .maybeSingle(),
  ]);

  if (asset) {
    const models = asset.models as unknown as { name: string | null; make: string | null } | null;
    const locations = asset.locations as unknown as { name: string | null } | null;
    const label = [asset.asset_tag, asset.name ?? models?.name].filter(Boolean).join(" · ");
    return {
      ok: true,
      action: "lookup",
      kind: "asset",
      code: asset.asset_tag ?? code,
      title: asset.asset_tag ?? "Asset",
      message: [
        asset.name,
        [models?.make, models?.name].filter(Boolean).join(" "),
        locations?.name,
      ]
        .filter(Boolean)
        .join(" · ") || label,
      assetId: asset.id as string,
    };
  }
  if (unitCase) {
    const locations = unitCase.locations as unknown as { name: string | null } | null;
    return {
      ok: true,
      action: "lookup",
      kind: "case",
      code: unitCase.code,
      title: `Flight case ${unitCase.code}`,
      message: [unitCase.name, locations?.name].filter(Boolean).join(" · "),
      caseId: unitCase.id as string,
    };
  }
  if (unit) {
    const models = unit.models as unknown as { name: string | null; make: string | null } | null;
    const unitCaseRel = unit.unit_cases as unknown as { code: string; name: string } | null;
    return {
      ok: true,
      action: "lookup",
      kind: "unit",
      code: unit.code,
      title: `Numbered unit ${unit.code}`,
      message: [
        [models?.make, models?.name].filter(Boolean).join(" "),
        unitCaseRel ? `case ${unitCaseRel.code}` : null,
        String(unit.status).replace(/_/g, " "),
      ]
        .filter(Boolean)
        .join(" · "),
      unitId: unit.id as string,
    };
  }
  return failure(code, `No asset, flight case or numbered unit matches ${code}.`);
}
