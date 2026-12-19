import { getLog, LOG_ENTITIES } from "@/lib/queries/log";
import Pagination from "@/components/pagination";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { formatWhen } from "@/lib/when";
import type { LogEntry } from "@/lib/types";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const ACTION_STYLES: Record<string, string> = {
  INSERT: "bg-positive-soft text-positive",
  UPDATE: "bg-info-soft text-info",
  DELETE: "bg-negative-soft text-negative",
};

const ACTION_LABELS: Record<string, string> = {
  INSERT: "Created",
  UPDATE: "Updated",
  DELETE: "Deleted",
};

// The database logs row operations; readers want the human version. A
// soft delete arrives as an UPDATE, so read the stamp to tell it apart.
function entryStyle(log: LogEntry): { label: string; className: string } {
  const softDeleted =
    log.action === "UPDATE" &&
    !!log.after?.deleted_at &&
    !log.before?.deleted_at;
  const key = softDeleted ? "DELETE" : log.action;
  return {
    label: ACTION_LABELS[key] ?? log.action,
    className: ACTION_STYLES[key] ?? "bg-page text-muted",
  };
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string; page?: string }>;
}) {
  const { entity, page } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const PAGE = 100;
  const current = Math.max(1, Number(page) || 1);
  const { logs, total } = await getLog(PAGE, entity, (current - 1) * PAGE);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const href = (target: number) => {
    const params = new URLSearchParams();
    if (entity) params.set("entity", entity);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return areaHref(`/inv/audit${query ? `?${query}` : ""}`, area);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">History</p>
        <h1 className="page-title mt-1">Log</h1>
        <p className="muted mt-1">
          Every create, edit and delete across inventory.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <a href={areaLink("/inv/audit")} className={!entity ? "pill-active" : "pill"}>
          All
        </a>
        {LOG_ENTITIES.map((name) => (
          <a
            key={name}
            href={areaLink(`/inv/audit?entity=${name}`)}
            className={entity === name ? "pill-active" : "pill"}
          >
            {name.replace("_", " ")}
          </a>
        ))}
      </div>

      <section className="card-flush">
        <div className="overflow-x-auto">
          <Table className="w-full min-w-[680px] text-sm">
            <TableHeader className="border-b border-line">
              <TableRow>
                <TableHead className="th">When</TableHead>
                <TableHead className="th">Action</TableHead>
                <TableHead className="th">Entity</TableHead>
                <TableHead className="th">Actor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {logs.map((log) => {
                const entry = entryStyle(log);
                return (
                <TableRow key={log.id} className="hover:bg-row-hover">
                  <TableCell className="td whitespace-nowrap text-muted">
                    {formatWhen(log.created_at) ?? "—"}
                  </TableCell>
                  <TableCell className="td">
                    <Badge variant="secondary" className={`badge ${entry.className}`}>
                      {entry.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="td">
                    <span className="text-ink">
                      {log.entity.replace("_", " ")}
                    </span>
                    {log.entity_id && (
                      <span className="ml-1.5 font-mono text-xs text-muted">
                        {log.entity_id.slice(0, 8)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="td">
                    {log.actor_name ?? (
                      <span className="text-muted">
                        {log.actor_id ? log.actor_id.slice(0, 8) : "system"}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
                );
              })}
              {logs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-ink">
                      No log entries yet
                    </p>
                    <p className="muted mt-1">
                      Changes to inventory will show up here.
                    </p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <Pagination page={current} pages={pages} href={href} />
    </div>
  );
}
