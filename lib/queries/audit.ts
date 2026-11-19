import { createServerClient } from "@/lib/supabase/server";
import type { AuditLog } from "@/lib/types";

export type AuditLogRow = AuditLog & { actor_name: string | null };

export const AUDIT_ENTITIES = [
  "assets",
  "numbered_units",
  "models",
  "categories",
  "locations",
  "maintenance_schedules",
  "maintenance_records",
] as const;

export async function getAuditLog(
  limit = 100,
  entity?: string,
): Promise<AuditLogRow[]> {
  const supabase = await createServerClient();
  let query = supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (entity) query = query.eq("entity", entity);

  const { data } = await query;
  const logs = (data ?? []) as AuditLog[];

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
