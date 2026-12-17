import { createServerClient } from "@/lib/supabase/server";
import type { LogEntry } from "@/lib/types";

export type LogRow = LogEntry & { actor_name: string | null };

// The Log lives in the inventory area; the project domain is PM noise there.
export const PROJECT_ENTITIES = [
  "projects",
  "project_items",
  "project_assignments",
  "clients",
  "venues",
] as const;

export const LOG_ENTITIES = [
  "assets",
  "numbered_units",
  "models",
  "categories",
  "locations",
  "maintenance_schedules",
  "maintenance_records",
  "purchases",
] as const;

export async function getLog(
  limit = 100,
  entity?: string,
  offset = 0,
): Promise<{ logs: LogRow[]; total: number }> {
  const supabase = await createServerClient();
  let query = supabase
    .from("logs")
    .select("*", { count: "exact" })
    .not("entity", "in", `("${PROJECT_ENTITIES.join('","')}")`)
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + limit - 1);
  if (entity) query = query.eq("entity", entity);

  const { data, count } = await query;
  const logs = (data ?? []) as LogEntry[];

  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter(Boolean))] as string[];
  const names = new Map<string, string | null>();
  if (actorIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", actorIds);
    for (const p of profiles ?? []) names.set(p.id, p.full_name);
  }

  return {
    logs: logs.map((l) => ({
      ...l,
      actor_name: l.actor_id ? (names.get(l.actor_id) ?? null) : null,
    })),
    total: count ?? logs.length,
  };
}
