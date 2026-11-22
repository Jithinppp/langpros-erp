import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import ClientEditor from "@/components/client-editor";
import ClientForm from "@/components/client-form";
import type { Client } from "@/lib/types";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = profile?.role === "PM";

  const { data } = await supabase.from("clients").select("*").order("name");
  const clients = (data ?? []) as Client[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">Clients</h1>
        <p className="muted mt-1">
          {clients.length} {clients.length === 1 ? "client" : "clients"}
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {clients.length === 0 && !isPM ? (
        <div className="card">
          <p className="muted">No clients yet.</p>
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line bg-page">
              <tr className="text-left">
                <th className="px-4 py-2 font-medium">Client</th>
                <th className="px-4 py-2 font-medium">Contacts</th>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2 font-medium">Website</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {clients.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    No clients yet — add the first one below.
                  </td>
                </tr>
              )}
              {clients.map((client) => (
                <tr
                  key={client.id}
                  className="border-b border-line last:border-0 transition-colors hover:bg-soft/60"
                >
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">{client.name}</p>
                    {client.notes && (
                      <p className="mt-0.5 truncate text-xs italic text-muted">
                        {client.notes}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {client.contacts.length === 0 ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <ul className="space-y-0.5">
                        {client.contacts.map((contact, index) => (
                          <li key={index} className="text-xs">
                            <span className="text-ink">{contact.name ?? "—"}</span>
                            {contact.phone && (
                              <span className="text-muted"> · {contact.phone}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {client.email ? (
                      <a
                        href={`mailto:${client.email}`}
                        className="text-brand hover:underline"
                      >
                        {client.email}
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {client.website ? (
                      <a
                        href={client.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand hover:underline"
                      >
                        site
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {isPM && <ClientEditor client={client} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isPM && (
        <section className="card">
          <h2 className="card-title mb-3">Add client</h2>
          <ClientForm />
        </section>
      )}
    </div>
  );
}
