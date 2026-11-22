import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import ProjectForm from "@/components/project-form";
import Link from "next/link";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await searchParams;
  const profile = await getProfile();
  if (profile?.role !== "PM") redirect("/pm");
  const supabase = await createServerClient();

  const [{ data: clients }, { data: types }, { data: venues }] =
    await Promise.all([
      supabase.from("clients").select("id, name").order("name"),
      supabase.from("project_types").select("id, name, code").order("name"),
      supabase
          .from("venues")
          .select("id, name, address, gmap_url")
          .order("name"),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">New project</h1>
        <p className="muted mt-1">
          The job number is assigned automatically when you save, like
          JOB-20261122-001. Types and venues are managed in{" "}
          <Link href="/pm/utils" className="text-brand hover:underline">
            Utils
          </Link>
          .
        </p>
      </div>

      <ProjectForm
        clients={clients ?? []}
        types={types ?? []}
        venues={venues ?? []}
      />
    </div>
  );
}
