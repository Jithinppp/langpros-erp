import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { companyDay } from "@/lib/when";
import { isLowStock } from "@/lib/stock";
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
  const today = companyDay();

  const countKind = (kind: AssetKind) =>
    supabase
      .from("assets")
      .select("*", { count: "exact", head: true })
      .eq("kind", kind);

  const [total, serialized, bulk, kit, bulkItems, dueMaintenanceItems] =
    await Promise.all([
      supabase.from("assets").select("*", { count: "exact", head: true }),
      countKind("serialized"),
      countKind("bulk"),
      countKind("kit"),
      // Low stock is a row-by-row rule (quantity vs min_stock), so page
      // through every bulk row rather than letting the 1000-row cap lie.
      fetchAllRows<Asset>((from, to) =>
        supabase
          .from("assets")
          .select("*")
          .eq("kind", "bulk")
          .order("id")
          .range(from, to),
      ),
      supabase
        .from("maintenance_schedules")
        .select("*, assets(name, asset_tag)")
        .lte("next_due_date", today)
        .order("next_due_date"),
    ]);

  const allBulk = bulkItems.data;
  const lowStockList = allBulk.filter(isLowStock);
  const dueList =
    (dueMaintenanceItems.data as unknown as DueMaintenance[]) ?? [];

  return {
    stats: {
      total: total.count ?? 0,
      serialized: serialized.count ?? 0,
      bulk: bulk.count ?? 0,
      kit: kit.count ?? 0,
      lowStock: lowStockList.length,
      dueMaintenance: dueList.length,
    },
    lowStockItems: lowStockList,
    dueMaintenance: dueList,
  };
}
