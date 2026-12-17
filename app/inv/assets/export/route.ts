import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isInvLike } from "@/lib/roles";
import { companyDay } from "@/lib/when";
import { logServerError } from "@/lib/errors";
import { toCsv, CSV_COLUMNS } from "@/lib/csv";

type ExportRow = {
  asset_tag: string | null;
  kind: string;
  name: string | null;
  serial_number: string | null;
  quantity: number;
  min_stock: number;
  status: string;
  condition: string;
  ownership: string;
  purchase_cost: number | null;
  purchases: {
    purchase_date: string | null;
    invoice_no: string | null;
    suppliers: { name: string | null } | null;
  } | null;
  case_number: string | null;
  warranty_until: string | null;
  notes: string | null;
  barcode: string | null;
  supplier_serial: string | null;
  models: {
    name: string | null;
    make: string | null;
    categories: { name: string | null } | null;
  } | null;
  locations: { name: string | null } | null;
  parent: { asset_tag: string | null }[] | null;
};

export async function GET(request: Request) {
  // Route handlers sit outside the /inv layout's gate; the CSV carries
  // purchase costs and invoice numbers, so check the role here too.
  const profile = await getProfile();
  if (!isInvLike(profile?.role)) {
    return new Response("Not allowed.", { status: 403 });
  }

  const template = new URL(request.url).searchParams.get("template") === "1";
  const rows: string[][] = [];

  if (template) {
    // One example row so the column order is obvious; delete it before import.
    rows.push([
      "EXAMPLE-00001",
      "serialized",
      "Wireless mic handheld",
      "Audio",
      "ULXD2",
      "Shure",
      "SN-123456",
      "1",
      "0",
      "available",
      "good",
      "owned",
      "Warehouse A",
      "",
      "2026-01-15",
      "1250.00",
      "Gulf Audio Supplies",
      "INV-2026-041",
      "FLC-00042",
      "2027-01-15",
      "Example row — replace or delete before importing",
      "5012345678900",
      "VENDOR-SN-7788",
    ]);
  }

  if (!template) {
    const supabase = await createServerClient();
    const { data, error } = await fetchAllRows<ExportRow>((from, to) =>
      supabase
        .from("assets")
        .select(
          "asset_tag, kind, name, serial_number, quantity, min_stock, status, condition, ownership, purchase_cost, case_number, warranty_until, notes, barcode, supplier_serial, models(name, make, categories(name)), locations(name), purchases(purchase_date, invoice_no, suppliers(name)), parent:assets!parent_kit_id(asset_tag)",
        )
        .order("asset_tag")
        // Bulk rows share a null tag; id keeps paging stable so no row is
        // skipped or repeated across pages.
        .order("id")
        .range(from, to),
    );
    if (error) {
      logServerError("assets.export", error);
      return new Response("Could not export the inventory.", { status: 500 });
    }

    for (const a of data) {
      rows.push([
        a.asset_tag ?? "",
        a.kind,
        a.name ?? "",
        a.models?.categories?.name ?? "",
        a.models?.name ?? "",
        a.models?.make ?? "",
        a.serial_number ?? "",
        String(a.quantity),
        String(a.min_stock),
        a.status,
        a.condition,
        a.ownership,
        a.locations?.name ?? "",
        a.parent?.[0]?.asset_tag ?? "",
        a.purchases?.purchase_date ?? "",
        a.purchase_cost != null ? String(a.purchase_cost) : "",
        a.purchases?.suppliers?.name ?? "",
        a.purchases?.invoice_no ?? "",
        a.case_number ?? "",
        a.warranty_until ?? "",
        a.notes ?? "",
        a.barcode ?? "",
        a.supplier_serial ?? "",
      ]);
    }
  }

  const filename = template
    ? "assets-template.csv"
    : `assets-${companyDay()}.csv`;

  // The template opens with a note row; the importer skips "#" lines.
  const header = template
    ? [
        [
          '# Dates (purchase_date, warranty_until) must be yyyy-mm-dd. Category and location must already exist in the app. Blank kind/status/condition/ownership default to serialized/available/good/owned. Delete the EXAMPLE row before importing.',
        ],
        [...CSV_COLUMNS],
      ]
    : [[...CSV_COLUMNS]];

  return new Response(toCsv([...header, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
