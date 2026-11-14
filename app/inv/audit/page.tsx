import { getAuditLog, AUDIT_ENTITIES } from "@/lib/queries/audit";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string }>;
}) {
  const { entity } = await searchParams;
  const logs = await getAuditLog(100, entity);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Audit log
      </h1>

      <div className="flex flex-wrap gap-2">
        <a
          href="/inv/audit"
          className={`rounded-md px-3 py-1.5 text-sm ${
            !entity
              ? "bg-brand text-white"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
          }`}
        >
          All
        </a>
        {AUDIT_ENTITIES.map((e) => (
          <a
            key={e}
            href={`/inv/audit?entity=${e}`}
            className={`rounded-md px-3 py-1.5 text-sm ${
              entity === e
                ? "bg-brand text-white"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            {e}
          </a>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 text-left text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-4 py-2 font-medium">Action</th>
              <th className="px-4 py-2 font-medium">Entity</th>
              <th className="px-4 py-2 font-medium">Actor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 text-slate-600">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                      l.action === "INSERT"
                        ? "bg-green-100 text-green-700"
                        : l.action === "DELETE"
                          ? "bg-red-100 text-red-700"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {l.action}
                  </span>
                </td>
                <td className="px-4 py-2 text-slate-700">
                  {l.entity}
                  {l.entity_id && (
                    <span className="ml-1 font-mono text-xs text-slate-400">
                      {l.entity_id.slice(0, 8)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2 text-slate-600">
                  {l.actor_name ?? (l.actor_id ? l.actor_id.slice(0, 8) : "system")}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No audit entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
