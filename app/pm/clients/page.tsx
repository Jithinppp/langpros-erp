import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { createClient, updateClient } from "../actions";
import type { Client } from "@/lib/types";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; edit?: string }>;
}) {
  const { error, edit } = await searchParams;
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

      {clients.length === 0 ? (
        <div className="card">
          <p className="muted">
            No clients yet. Add one and it shows up in every new project form.
          </p>
        </div>
      ) : (
        <section className="card">
          <ul className="row-divide">
            {clients.map((client) =>
              isPM && edit === client.id ? (
                <li key={client.id} className="py-4">
                  <form action={updateClient} className="form-stack">
                    <input type="hidden" name="id" value={client.id} />
                    <div className="form-grid">
                      <label>
                        <span className="label">Name</span>
                        <input
                          name="name"
                          defaultValue={client.name}
                          required
                          maxLength={120}
                          className="input"
                        />
                      </label>
                      <label>
                        <span className="label">Contact</span>
                        <input
                          name="contact"
                          defaultValue={client.contact ?? ""}
                          maxLength={120}
                          className="input"
                        />
                      </label>
                      <label>
                        <span className="label">Phone</span>
                        <input
                          name="phone"
                          defaultValue={client.phone ?? ""}
                          maxLength={60}
                          className="input"
                        />
                      </label>
                      <label>
                        <span className="label">Email</span>
                        <input
                          name="email"
                          type="email"
                          defaultValue={client.email ?? ""}
                          maxLength={160}
                          className="input"
                        />
                      </label>
                    </div>
                    <label>
                      <span className="label">Notes</span>
                      <textarea
                        name="notes"
                        rows={2}
                        maxLength={500}
                        defaultValue={client.notes ?? ""}
                        className="input"
                      />
                    </label>
                    <div className="form-actions">
                      <Link href="/pm/clients" className="btn-ghost">
                        Cancel
                      </Link>
                      <button className="btn-primary">Save client</button>
                    </div>
                  </form>
                </li>
              ) : (
                <li
                  key={client.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-ink">{client.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {[
                        client.contact,
                        client.phone,
                        client.email,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                  </div>
                  {isPM && (
                    <Link
                      href={`/pm/clients?edit=${client.id}`}
                      className="btn-small shrink-0"
                    >
                      Edit
                    </Link>
                  )}
                </li>
              ),
            )}
          </ul>
        </section>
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
              <label>
                <span className="label">Phone</span>
                <input name="phone" maxLength={60} className="input" />
              </label>
              <label>
                <span className="label">Email</span>
                <input name="email" type="email" maxLength={160} className="input" />
              </label>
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
    </div>
  );
}
