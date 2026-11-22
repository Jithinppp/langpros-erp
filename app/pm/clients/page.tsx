import { createServerClient } from "@/lib/supabase/server";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import ClientFields from "@/components/client-fields";
import type { Client } from "@/lib/types";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();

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

      <div className="flex justify-end">
        <AddModal
          title="Add client"
          trigger={
            <span className="btn-primary">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add client
            </span>
          }
        >
          <ClientFields />
        </AddModal>
      </div>

      {clients.length === 0 ? (
        <div className="card">
          <p className="muted">No clients yet.</p>
        </div>
      ) : (
        <section className="card overflow-x-auto p-0">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b border-line bg-page">
              <tr className="text-left">
                <th className="px-4 py-2 font-medium">Client</th>
                <th className="px-4 py-2 font-medium">Contacts</th>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2 font-medium">Website</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.id} className="border-b border-line last:border-0">
                  <td colSpan={4} className="p-0">
                    <DetailEditModal
                      title={client.name}
                      trigger={
                        <div className="grid w-full grid-cols-[1.3fr_1fr_0.8fr_0.4fr] items-center gap-4 px-4 py-2.5 transition-colors hover:bg-soft/70">
                          <div className="min-w-0">
                            <p className="font-medium text-ink">{client.name}</p>
                            {client.notes && (
                              <p className="mt-0.5 truncate text-xs italic text-muted">
                                {client.notes}
                              </p>
                            )}
                          </div>
                          <div className="min-w-0 text-xs text-muted">
                            {client.contacts.length === 0
                              ? "—"
                              : client.contacts.map((c) => c.name ?? "—").join(", ")}
                          </div>
                          <div className="min-w-0 text-xs text-muted">
                            {client.email ?? "—"}
                          </div>
                          <div className="text-xs text-muted">
                            {client.website ? "site" : "—"}
                          </div>
                        </div>
                      }
                      detail={
                        <div className="space-y-4">
                          <div>
                            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                              Contacts
                            </p>
                            {client.contacts.length === 0 ? (
                              <p className="muted mt-1 text-sm">—</p>
                            ) : (
                              <ul className="mt-1 space-y-1">
                                {client.contacts.map((contact, index) => (
                                  <li key={index} className="text-sm">
                                    <span className="text-ink">{contact.name ?? "—"}</span>
                                    {contact.phone && (
                                      <span className="text-muted"> · {contact.phone}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                                Email
                              </p>
                              <p className="mt-1 text-sm">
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
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                                Website
                              </p>
                              <p className="mt-1 text-sm">
                                {client.website ? (
                                  <a
                                    href={client.website}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-brand hover:underline"
                                  >
                                    {client.website.replace(/^https?:\/\//, "")}
                                  </a>
                                ) : (
                                  <span className="text-muted">—</span>
                                )}
                              </p>
                            </div>
                          </div>
                          {client.notes && (
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                                Notes
                              </p>
                              <p className="mt-1 text-sm italic text-muted">{client.notes}</p>
                            </div>
                          )}
                        </div>
                      }
                      edit={<ClientFields client={client} />}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
