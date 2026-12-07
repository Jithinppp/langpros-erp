import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { canManageInventory } from "@/lib/roles";
import { companyDay } from "@/lib/when";
import { logServerError } from "@/lib/errors";
import { toCsv } from "@/lib/csv";

const HEADER = [
  "code",
  "make",
  "model",
  "category",
  "serial_number",
  "location",
  "status",
  "notes",
  "created_at",
];

type ExportRow = {
  code: string;
  serial_number: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  models: {
    name: string | null;
    make: string | null;
    categories: { name: string | null } | null;
  } | null;
  locations: { name: string | null } | null;
};

export async function GET() {
  // Route handlers sit outside the /inv layout's gate.
  const profile = await getProfile();
  if (!canManageInventory(profile?.role)) {
    return new Response("Not allowed.", { status: 403 });
  }

  const supabase = await createServerClient();
  const { data, error } = await fetchAllRows<ExportRow>((from, to) =>
    supabase
      .from("numbered_units")
      .select(
        "code, serial_number, status, notes, created_at, models(name, make, categories(name)), locations(name)",
      )
      .order("code")
      .range(from, to),
  );
  if (error) {
    logServerError("numberedUnits.export", error);
    return new Response("Could not export the units.", { status: 500 });
  }

  const rows = data.map((unit) => [
    unit.code,
    unit.models?.make ?? "",
    unit.models?.name ?? "",
    unit.models?.categories?.name ?? "",
    unit.serial_number ?? "",
    unit.locations?.name ?? "",
    unit.status,
    unit.notes ?? "",
    unit.created_at.slice(0, 10),
  ]);

  const filename = `numbered-units-${companyDay()}.csv`;
  return new Response(toCsv([HEADER, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
