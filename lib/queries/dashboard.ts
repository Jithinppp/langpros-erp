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

  const [total, serialized, kit, bulkItems, dueMaintenanceItems] =
    await Promise.all([
      supabase.from("assets").select("*", { count: "exact", head: true }),
      countKind("serialized"),
      countKind("kit"),
      supabase.from("assets").select("*").eq("kind", "bulk"),
      supabase
        .from("maintenance_schedules")
        .select("*, assets(name, asset_tag)")
        .lte("next_due_date", today)
        .order("next_due_date"),
    ]);

  const allBulk = bulkItems.data ?? [];
  const lowStockList = allBulk.filter(
    (a) => a.min_stock > 0 && a.quantity <= a.min_stock,
  );
  const dueList =
    (dueMaintenanceItems.data as unknown as DueMaintenance[]) ?? [];

  return {
    stats: {
      total: total.count ?? 0,
      serialized: serialized.count ?? 0,
      bulk: allBulk.length,
      kit: kit.count ?? 0,
      lowStock: lowStockList.length,
      dueMaintenance: dueList.length,
    },
    lowStockItems: lowStockList,
    dueMaintenance: dueList,
  };
}
