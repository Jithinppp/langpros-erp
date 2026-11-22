import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import ClientEditor from "@/components/client-editor";
import ClientForm from "@/components/client-form";
import type { Client } from "@/lib/types";

const phoneList = (client: Client) =>
  (client.phones ?? client.phone ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" · ");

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

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {isPM && (
          <section className="card">
            <h2 className="card-title mb-3">Add client</h2>
            <ClientForm />
          </section>
        )}

        <section className="card overflow-x-auto p-0">
          <h2 className="card-title px-4 py-3">All clients</h2>
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-line bg-page">
              <tr className="text-left">
                <th className="px-4 py-2 font-medium">Client</th>
                <th className="px-4 py-2 font-medium">Contact</th>
                <th className="px-4 py-2 font-medium">Phones</th>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {clients.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    No clients yet{isPM ? " — add the first one." : "."}
                  </td>
                </tr>
              )}
              {clients.map((client) => (
                <tr
                  key={client.id}
                  className="border-b border-line last:border-0 transition-colors hover:bg-soft/60"
                >
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">
                      {client.name}
                      {client.website && (
                        <a
                          href={client.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 text-xs font-medium text-brand hover:underline"
                        >
                          site
                        </a>
                      )}
                    </p>
                    {client.notes && (
                      <p className="mt-0.5 truncate text-xs italic text-muted">
                        {client.notes}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-muted">
                    {client.contact ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-muted">
                    {phoneList(client) || "—"}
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
                  <td className="px-4 py-2.5 text-right">
                    {isPM && <ClientEditor client={client} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
