import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import SupplierForm from "@/components/supplier-form";
import SupplierEditor from "@/components/supplier-editor";
import { removeSupplier } from "./actions";
import type { Supplier } from "@/lib/types";

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();

  const { data } = await supabase
    .from("suppliers")
    .select("*")
    .order("name");
  const suppliers = (data ?? []) as Supplier[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Suppliers</h1>
        <p className="muted mt-1">
          {suppliers.length} {suppliers.length === 1 ? "supplier" : "suppliers"}
          {" · assets pick them by name on import"}
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Add supplier</h2>
        <SupplierForm />
      </section>

      {suppliers.length > 0 && (
        <section className="card overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-page">
              <tr className="text-left">
                <th className="px-4 py-2 font-medium">Supplier</th>
                <th className="px-4 py-2 font-medium">Contacts</th>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2 font-medium">Website</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {suppliers.map((supplier) => (
                <tr
                  key={supplier.id}
                  className="border-b border-line last:border-0 transition-colors hover:bg-soft/60"
                >
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">{supplier.name}</p>
                    {supplier.notes && (
                      <p className="mt-0.5 truncate text-xs italic text-muted">
                        {supplier.notes}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {supplier.contacts.length === 0 ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <ul className="space-y-0.5">
                        {supplier.contacts.map((contact, index) => (
                          <li key={index} className="text-xs">
                            <span className="text-ink">{contact.name ?? "—"}</span>
                            {contact.role && (
                              <span className="text-muted"> ({contact.role})</span>
                            )}
                            {contact.phone && (
                              <span className="text-muted"> · {contact.phone}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {supplier.email ? (
                      <a
                        href={`mailto:${supplier.email}`}
                        className="text-brand hover:underline"
                      >
                        {supplier.email}
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {supplier.website ? (
                      <a
                        href={supplier.website}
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
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <SupplierEditor supplier={supplier} />
                      <ConfirmAction
                        action={removeSupplier}
                        hidden={{ id: supplier.id }}
                        trigger="✕"
                        triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                        triggerLabel={`Remove ${supplier.name}`}
                        title={`Remove ${supplier.name}?`}
                        description="Assets naming this supplier keep their reference; the Log keeps the record."
                      />
                    </div>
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
