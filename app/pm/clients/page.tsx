import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import ClientEditor from "@/components/client-editor";
import { createClient } from "../actions";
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

  const { data } = await supabase
    .from("clients")
    .select("*")
    .order("name");
  const clients = (data ?? []) as Client[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">Clients</h1>
        <p className="muted mt-1">
          {clients.length} {clients.length === 1 ? "client" : "clients"} ·
          pick them straight onto new jobs
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {isPM && (
        <section className="card">
          <h2 className="card-title mb-3">Add client</h2>
          <form action={createClient} className="form-stack">
            <div className="form-grid">
              <label>
                <span className="label">Name</span>
                <input name="name" required maxLength={120} className="input" />
              </label>
              <label>
                <span className="label">Contact</span>
                <input name="contact" maxLength={120} className="input" />
              </label>
            </div>
            <div className="form-grid">
              <label>
                <span className="label">Phone numbers</span>
                <textarea
                  name="phones"
                  rows={2}
                  maxLength={500}
                  placeholder="One per line"
                  className="input"
                />
              </label>
              <div className="space-y-4">
                <label>
                  <span className="label">Email</span>
                  <input name="email" type="email" maxLength={160} className="input" />
                </label>
                <label>
                  <span className="label">Website</span>
                  <input
                    name="website"
                    maxLength={240}
                    placeholder="https://…"
                    className="input"
                  />
                </label>
              </div>
            </div>
            <label>
              <span className="label">Notes</span>
              <textarea name="notes" rows={2} maxLength={500} className="input" />
            </label>
            <div className="form-actions">
              <button className="btn-primary">Add client</button>
            </div>
          </form>
        </section>
      )}

      {clients.length === 0 ? (
        <div className="card">
          <p className="muted">No clients yet.</p>
        </div>
      ) : (
        <section className="card">
          <h2 className="card-title mb-3">All clients</h2>
          <ul className="row-divide">
            {clients.map((client) => (
              <li
                key={client.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm text-ink">
                    {client.name}
                    {client.website && (
                      <a
                        href={client.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 text-xs font-medium text-brand hover:underline"
                      >
                        website
                      </a>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {[
                      client.contact,
                      phoneList(client),
                      client.email,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>
                {isPM && <ClientEditor client={client} />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
