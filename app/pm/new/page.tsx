import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import ProjectForm from "@/components/project-form";
import Link from "next/link";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const profile = await getProfile();
  if (!isPmLike(profile?.role)) redirect("/pm");
  const supabase = await createServerClient();

  const [{ data: clients }, { data: types }, { data: venues }] =
    await Promise.all([
      fetchAllRows<{ id: string; name: string }>((from, to) =>
        supabase
          .from("clients")
          .select("id, name")
          .is("deleted_at", null)
          .order("name")
          .order("id")
          .range(from, to),
      ),
      fetchAllRows<{ id: string; name: string; code: string | null }>(
        (from, to) =>
          supabase
            .from("project_types")
            .select("id, name, code")
            .is("deleted_at", null)
            .order("name")
            .order("id")
            .range(from, to),
      ),
      fetchAllRows<{
        id: string;
        name: string;
        address: string | null;
        gmap_url: string | null;
      }>((from, to) =>
        supabase
          .from("venues")
          .select("id, name, address, gmap_url")
          .is("deleted_at", null)
          .order("name")
          .order("id")
          .range(from, to),
      ),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">New project</h1>
        <p className="muted mt-1">
          The job number is assigned automatically when you save, like
          JOB-20261122-001. Project types are managed in{" "}
          <Link href={areaLink("/pm/utils")} className="text-brand hover:underline">
            Utils
          </Link>{" "}
          and venues in{" "}
          <Link href={areaLink("/pm/venues")} className="text-brand hover:underline">
            Venues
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
