import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { AddModal } from "@/components/entity-modal";
import ClientFields from "@/components/client-fields";
import ClientList from "@/components/client-list";
import type { Client } from "@/lib/types";
import { PlusIcon } from "@/components/icons";

export default async function ClientsPage() {
  const supabase = await createServerClient();
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);

  const { data } = await fetchAllRows<Client>((from, to) =>
    supabase
      .from("clients")
      .select("*")
      .is("deleted_at", null)
      .order("name")
      .order("id")
      .range(from, to),
  );
  const clients = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Clients</h1>
        <p className="muted mt-1">
          {clients.length} {clients.length === 1 ? "client" : "clients"}
        </p>
      </div>

      <div className="flex items-center justify-end gap-2">
        <Link href={areaLink("/pm/clients/archived")} className="btn-ghost">
          Archived
        </Link>
        <AddModal
          title="Add client"
          trigger={
            <span className="btn-primary">
              <PlusIcon />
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
        <section className="card">
          <ClientList clients={clients} />
        </section>
      )}
    </div>
  );
}
