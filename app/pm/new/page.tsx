import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { createProject, createProjectType } from "../actions";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const profile = await getProfile();
  if (profile?.role !== "PM") redirect("/pm");
  const supabase = await createServerClient();

  const [{ data: clients }, { data: types }] = await Promise.all([
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("project_types").select("id, name, code").order("name"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">New project</h1>
        <p className="muted mt-1">
          The job number is assigned automatically when you save, like
          JOB-20261122-001.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Kept outside the createProject form: a form inside a form is
          invalid HTML and the Add button would submit the project instead. */}
      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-medium text-muted transition-colors hover:text-brand">
          Add a project type
        </summary>
        <form action={createProjectType} className="form-section mt-3 flex gap-2">
          <input
            name="name"
            placeholder="Name (SI, dry hire)"
            required
            maxLength={80}
            className="input"
          />
          <input
            name="code"
            placeholder="Code (SI)"
            required
            maxLength={12}
            pattern="[A-Za-z0-9_-]*"
            className="input w-32 shrink-0"
          />
          <button className="btn-ghost shrink-0">Add</button>
        </form>
      </details>

      <form action={createProject} className="card form-stack max-w-2xl">
        <div className="form-grid">
          <label>
            <span className="label">Client</span>
            <select name="client_id" className="input select">
              <option value="">— none —</option>
              {(clients ?? []).map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
            <Link
              href="/pm/clients"
              className="mt-1 inline-block text-xs font-medium text-muted transition-colors hover:text-brand"
            >
              Manage clients
            </Link>
          </label>
          <label>
            <span className="label">Type</span>
            <select name="project_type_id" className="input select">
              <option value="">— none —</option>
              {(types ?? []).map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                  {type.code ? ` (${type.code})` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          <span className="label">Event name</span>
          <input name="event_name" maxLength={160} className="input" />
        </label>

        <div className="form-grid">
          <label>
            <span className="label">Load-in date</span>
            <input name="load_in_date" type="date" className="input" />
          </label>
          <label>
            <span className="label">Load-out date</span>
            <input name="load_out_date" type="date" className="input" />
          </label>
        </div>

        <div className="form-grid">
          <label>
            <span className="label">Venue</span>
            <input name="venue" maxLength={160} className="input" />
          </label>
          <label>
            <span className="label">Hall</span>
            <input name="hall_name" maxLength={120} className="input" />
          </label>
        </div>

        <div className="form-grid">
          <label>
            <span className="label">Address</span>
            <input name="address" maxLength={240} className="input" />
          </label>
          <div className="grid grid-cols-[1fr_8rem] gap-3">
            <label>
              <span className="label">City</span>
              <input name="city" maxLength={120} className="input" />
            </label>
            <label>
              <span className="label">Postcode</span>
              <input name="postcode" maxLength={16} className="input" />
            </label>
          </div>
        </div>

        <label>
          <span className="label">Notes</span>
          <textarea name="notes" rows={2} maxLength={500} className="input" />
        </label>

        <div className="form-actions">
          <Link href="/pm" className="btn-ghost">
            Cancel
          </Link>
          <button className="btn-primary">Create project</button>
        </div>
      </form>
    </div>
  );
}
