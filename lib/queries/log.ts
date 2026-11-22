import { createServerClient } from "@/lib/supabase/server";
import type { LogEntry } from "@/lib/types";

export type LogRow = LogEntry & { actor_name: string | null };

export const LOG_ENTITIES = [
  "assets",
  "numbered_units",
  "models",
  "categories",
  "locations",
  "maintenance_schedules",
  "maintenance_records",
  "projects",
  "project_items",
  "clients",
  "venues",
] as const;

export async function getLog(
  limit = 100,
  entity?: string,
): Promise<LogRow[]> {
  const supabase = await createServerClient();
  let query = supabase
    .from("logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (entity) query = query.eq("entity", entity);

  const { data } = await query;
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

  return logs.map((l) => ({
    ...l,
    actor_name: l.actor_id ? (names.get(l.actor_id) ?? null) : null,
  }));
}
