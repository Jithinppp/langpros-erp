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

// Mirrors the web tech scan console: an open checkout on this project checks
// an asset back in; otherwise a planned asset checks out. Flight-case codes do
// the same for every numbered unit inside the case.
export async function scanForProject(
  projectId: string,
  rawCode: string,
): Promise<ScanOutcome> {
  const code = normalizeScannedCode(rawCode);
  if (!code) return failure("", "Scan or type a code first.");

  const { data: asset } = await supabase
    .from("assets")
    .select("id, asset_tag, name, status")
    .ilike("asset_tag", exactLike(code))
    .is("deleted_at", null)
    .maybeSingle();

  if (asset) {
    const assetId = asset.id as string;
    const label = [asset.asset_tag, asset.name].filter(Boolean).join(" · ");

    const { data: open } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .eq("asset_id", assetId)
      .is("checked_in_at", null)
      .maybeSingle();

    if (open) {
      const { error } = await supabase.rpc("checkin_asset", {
        p_checkout: open.id,
        p_condition: "good",
        p_notes: null,
      });
      if (error) {
        return {
          ok: false,
          action: "error",
          kind: "asset",
          code: asset.asset_tag ?? code,
          title: "Check-in failed",
          message: rpcMessage(error),
          assetId,
        };
      }
      return {
        ok: true,
        action: "checked_in",
        kind: "asset",
        code: asset.asset_tag ?? code,
        title: `Checked in ${asset.asset_tag ?? code}`,
        message: label,
        assetId,
      };
    }

    const { data: planned } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("asset_id", assetId)
      .maybeSingle();
    if (!planned) {
      return failure(
        asset.asset_tag ?? code,
        `${asset.asset_tag ?? code} is not on this project's gear list.`,
      );
    }

    const { error } = await supabase.rpc("checkout_asset", {
      p_asset: assetId,
      p_condition: "good",
      p_notes: null,
      p_project: projectId,
    });
    if (error) {
      return {
        ok: false,
        action: "error",
        kind: "asset",
        code: asset.asset_tag ?? code,
        title: "Check-out failed",
        message: rpcMessage(error),
        assetId,
      };
    }
    return {
      ok: true,
      action: "checked_out",
      kind: "asset",
      code: asset.asset_tag ?? code,
      title: `Checked out ${asset.asset_tag ?? code}`,
      message: label,
      assetId,
    };
  }

  const { data: unitCase } = await supabase
    .from("unit_cases")
    .select("id, code, name")
    .ilike("code", exactLike(code))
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
      return failure(unitCase.code, `${unitCase.code} has no units inside.`);
    }

    const { data: openUnits } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .in("unit_id", unitIds)
      .is("checked_in_at", null)
      .limit(1);

    if ((openUnits ?? []).length > 0) {
      const { data: count, error } = await supabase.rpc("checkin_case", {
        p_case: caseId,
        p_project: projectId,
      });
      if (error) {
        return {
          ok: false,
          action: "error",
          kind: "case",
          code: unitCase.code,
          title: "Case check-in failed",
          message: rpcMessage(error),
          caseId,
        };
      }
      const units = Number(count ?? 0);
      return {
        ok: true,
        action: "checked_in",
        kind: "case",
        code: unitCase.code,
        title: `Checked in case ${unitCase.code}`,
        message: `${units} ${units === 1 ? "unit" : "units"} returned · ${label}`,
        caseId,
      };
    }

    const { data: checkedOutCount, error } = await supabase.rpc("checkout_case", {
      p_case: caseId,
      p_project: projectId,
    });
    if (error) {
      return {
        ok: false,
        action: "error",
        kind: "case",
        code: unitCase.code,
        title: "Case check-out failed",
        message: rpcMessage(error),
        caseId,
      };
    }
    const units = Number(checkedOutCount ?? unitIds.length);
    return {
      ok: true,
      action: "checked_out",
      kind: "case",
      code: unitCase.code,
      title: `Checked out case ${unitCase.code}`,
      message: `${units} ${units === 1 ? "unit" : "units"} planned out · ${label}`,
      caseId,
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
    return failure(
      unit.code,
      caseCode
        ? `Unit ${unit.code} is in flight case ${caseCode} — scan the case code to move its units.`
        : `Unit ${unit.code} is not linked to a flight case. Scan an asset tag or case code.`,
    );
  }

  return failure(code, `No asset, flight case or numbered unit matches ${code}.`);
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
