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
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
        Audit log
      </h1>

      <div className="flex flex-wrap gap-2">
        <a
          href="/inv/audit"
          className={`rounded-md px-3 py-1.5 text-sm ${
            !entity
              ? "bg-zinc-900 text-white"
              : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100"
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
                ? "bg-zinc-900 text-white"
                : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100"
            }`}
          >
            {e}
          </a>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-left text-zinc-500">
            <tr>
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-4 py-2 font-medium">Action</th>
              <th className="px-4 py-2 font-medium">Entity</th>
              <th className="px-4 py-2 font-medium">Actor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-zinc-50">
                <td className="px-4 py-2 text-zinc-600">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                      l.action === "INSERT"
                        ? "bg-green-100 text-green-700"
                        : l.action === "DELETE"
                          ? "bg-red-100 text-red-700"
                          : "bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    {l.action}
                  </span>
                </td>
                <td className="px-4 py-2 text-zinc-700">
                  {l.entity}
                  {l.entity_id && (
                    <span className="ml-1 font-mono text-xs text-zinc-400">
                      {l.entity_id.slice(0, 8)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2 text-zinc-600">
                  {l.actor_name ?? (l.actor_id ? l.actor_id.slice(0, 8) : "system")}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-zinc-500">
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
