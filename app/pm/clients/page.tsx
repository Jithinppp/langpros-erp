import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { AddModal } from "@/components/entity-modal";
import ClientFields from "@/components/client-fields";
import ClientList from "@/components/client-list";
import type { Client } from "@/lib/types";
import { PlusIcon } from "@/components/icons";

export default async function ClientsPage() {
  const supabase = await createServerClient();

  const { data } = await fetchAllRows<Client>((from, to) =>
    supabase
      .from("clients")
      .select("*")
      .order("name")
      .order("id")
      .range(from, to),
  );
  const clients = data;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">Clients</h1>
        <p className="muted mt-1">
          {clients.length} {clients.length === 1 ? "client" : "clients"}
        </p>
      </div>

      <div className="flex justify-end">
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
        <section className="card overflow-x-auto p-0">
          <ClientList clients={clients} />
        </section>
      )}
    </div>
  );
}
