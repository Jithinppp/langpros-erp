import { getAuditLog, AUDIT_ENTITIES } from "@/lib/queries/audit";

const ACTION_STYLES: Record<string, string> = {
  INSERT: "bg-emerald-50 text-emerald-700",
  UPDATE: "bg-brand-soft text-brand",
  DELETE: "bg-red-50 text-red-700",
};

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string }>;
}) {
  const { entity } = await searchParams;
  const logs = await getAuditLog(100, entity);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">History</p>
        <h1 className="page-title mt-1">Audit log</h1>
        <p className="muted mt-1">
          Every create, edit and delete across inventory.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <a href="/inv/audit" className={!entity ? "pill-active" : "pill"}>
          All
        </a>
        {AUDIT_ENTITIES.map((name) => (
          <a
            key={name}
            href={`/inv/audit?entity=${name}`}
            className={entity === name ? "pill-active" : "pill"}
          >
            {name.replace("_", " ")}
          </a>
        ))}
      </div>

      <section className="card p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/60">
              <tr>
                <th className="th">When</th>
                <th className="th">Action</th>
                <th className="th">Entity</th>
                <th className="th">Actor</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="td whitespace-nowrap text-slate-500">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="td">
                    <span
                      className={`badge ${
                        ACTION_STYLES[log.action] ??
                        "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="td">
                    <span className="text-ink">
                      {log.entity.replace("_", " ")}
                    </span>
                    {log.entity_id && (
                      <span className="ml-1.5 font-mono text-xs text-slate-400">
                        {log.entity_id.slice(0, 8)}
                      </span>
                    )}
                  </td>
                  <td className="td">
                    {log.actor_name ?? (
                      <span className="text-slate-400">
                        {log.actor_id ? log.actor_id.slice(0, 8) : "system"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-ink">
                      No audit entries yet
                    </p>
                    <p className="muted mt-1">
                      Changes to inventory will show up here.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
