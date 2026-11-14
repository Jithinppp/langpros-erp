import { createServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/maintenance";
import type { Asset, AssetKind, MaintenanceSchedule } from "@/lib/types";

export type DueMaintenance = MaintenanceSchedule & {
  assets: { name: string | null; asset_tag: string | null } | null;
};

export type DashboardData = {
  stats: {
    total: number;
    serialized: number;
    bulk: number;
    kit: number;
    lowStock: number;
    dueMaintenance: number;
  };
  lowStockItems: Asset[];
  dueMaintenance: DueMaintenance[];
};

export async function getDashboardData(): Promise<DashboardData> {
  const supabase = await createServerClient();
  const today = formatDate(new Date());

  const countKind = (kind: AssetKind) =>
    supabase
      .from("assets")
      .select("*", { count: "exact", head: true })
      .eq("kind", kind);

  const [
    total,
    serialized,
    bulk,
    kit,
    dueMaintenance,
    bulkItems,
    dueMaintenanceItems,
  ] = await Promise.all([
    supabase.from("assets").select("*", { count: "exact", head: true }),
    countKind("serialized"),
    countKind("bulk"),
    countKind("kit"),
    supabase
      .from("maintenance_schedules")
      .select("*", { count: "exact", head: true })
      .lte("next_due_date", today),
    supabase.from("assets").select("*").eq("kind", "bulk"),
    supabase
      .from("maintenance_schedules")
      .select("*, assets(name, asset_tag)")
      .lte("next_due_date", today)
      .order("next_due_date"),
  ]);

  const lowStockList = (bulkItems.data ?? []).filter(
    (a) => a.min_stock > 0 && a.quantity <= a.min_stock,
  );

  return {
    stats: {
      total: total.count ?? 0,
      serialized: serialized.count ?? 0,
      bulk: bulk.count ?? 0,
      kit: kit.count ?? 0,
      lowStock: lowStockList.length,
      dueMaintenance: dueMaintenance.count ?? 0,
    },
    lowStockItems: lowStockList,
    dueMaintenance:
      (dueMaintenanceItems.data as unknown as DueMaintenance[]) ?? [],
  };
}
