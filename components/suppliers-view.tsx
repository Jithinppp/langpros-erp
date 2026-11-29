import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import SupplierFields from "@/components/supplier-fields";
import { removeSupplier } from "@/app/inv/suppliers/actions";
import type { Supplier } from "@/lib/types";

// The suppliers list, shared by the INV page (manage) and the PM tab
// (read-only: no add, no edit, no remove — the RLS allows INV writes only).
export default async function SuppliersView({
  canManage,
  basePath = "/inv/suppliers",
}: {
  canManage: boolean;
  /** Where the remove action returns to. */
  basePath?: string;
}) {
  const supabase = await createServerClient();

  const { data } = await supabase
    .from("suppliers")
    .select("*")
    .order("name");
  const suppliers = (data ?? []) as Supplier[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">{canManage ? "Inventory" : "Projects"}</p>
        <h1 className="page-title mt-1">Suppliers</h1>
        <p className="muted mt-1">
          {suppliers.length} {suppliers.length === 1 ? "supplier" : "suppliers"}
          {canManage
            ? " · assets pick them by name on import"
            : " · who you buy and sub-rent from"}
        </p>
      </div>

      {canManage && (
        <div className="flex justify-end">
          <AddModal
            title="Add supplier"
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
                Add supplier
              </span>
            }
          >
            <SupplierFields />
          </AddModal>
        </div>
      )}

      {suppliers.length === 0 ? (
        <div className="card">
          <p className="muted">
            {canManage
              ? "No suppliers yet — every vendor name on an imported asset becomes one automatically."
              : "No suppliers recorded yet."}
          </p>
        </div>
      ) : (
        <section className="card overflow-x-auto p-0">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-[1.3fr_1fr_0.8fr_0.4fr_4.5rem] items-center bg-page text-sm">
              <span className="px-4 py-2 font-medium">Supplier</span>
              <span className="px-4 py-2 font-medium">Contacts</span>
              <span className="px-4 py-2 font-medium">Email</span>
              <span className="px-4 py-2 font-medium">Website</span>
              {canManage && <span className="px-3" />}
            </div>
            {suppliers.map((supplier) => (
              <div
                key={supplier.id}
                className="grid grid-cols-[1.3fr_1fr_0.8fr_0.4fr_4.5rem] items-center border-t border-line"
              >
                <DetailEditModal
                  wrapperClassName="contents"
                  triggerClassName="col-span-4"
                  title={supplier.name}
                  trigger={
                    <div className="grid grid-cols-[1.3fr_1fr_0.8fr_0.4fr] items-center transition-colors hover:bg-soft/70">
                      <div className="min-w-0 px-4 py-2.5">
                        <p className="truncate font-medium text-ink">
                          {supplier.name}
                        </p>
                        {supplier.notes && (
                          <p className="mt-0.5 truncate text-xs italic text-muted">
                            {supplier.notes}
                          </p>
                        )}
                      </div>
                      <p className="min-w-0 truncate px-4 text-xs text-muted">
                        {supplier.contacts.length === 0
                          ? "—"
                          : supplier.contacts
                              .map(
                                (contact) =>
                                  `${contact.name ?? "—"}${contact.role ? ` (${contact.role})` : ""}`,
                              )
                              .join(", ")}
                      </p>
                      <p className="min-w-0 truncate px-4 text-xs text-muted">
                        {supplier.email ?? "—"}
                      </p>
                      <p className="px-4 text-xs text-muted">
                        {supplier.website ? "site" : "—"}
                      </p>
                    </div>
                  }
                  detail={
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                          Contacts
                        </div>
                        {supplier.contacts.length === 0 ? (
                          <p className="muted mt-1 text-sm">—</p>
                        ) : (
                          <ul className="mt-1 space-y-1">
                            {supplier.contacts.map((contact, index) => (
                              <li key={index} className="text-sm">
                                <span className="text-ink">
                                  {contact.name ?? "—"}
                                  {contact.role && (
                                    <span className="text-muted"> — {contact.role}</span>
                                  )}
                                </span>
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
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6" /></svg>
                            Email
                          </div>
                          <p className="mt-1 text-sm text-ink">
                            {supplier.email ? (
                              <a
                                href={`mailto:${supplier.email}`}
                                className="text-brand hover:underline"
                              >
                                {supplier.email}
                              </a>
                            ) : (
                              "—"
                            )}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                            Website
                          </div>
                          <p className="mt-1 text-sm">
                            {supplier.website ? (
                              <a
                                href={supplier.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-brand hover:underline"
                              >
                                {supplier.website.replace(/^https?:\/\//, "")}
                              </a>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </p>
                        </div>
                      </div>
                      {supplier.notes && (
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg>
                            Notes
                          </div>
                          <p className="mt-1 text-sm italic text-muted">
                            {supplier.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  }
                  edit={
                    canManage ? <SupplierFields supplier={supplier} /> : undefined
                  }
                />
                {canManage && (
                  <div className="flex items-center justify-end py-2 pr-4">
                    <ConfirmAction
                      action={removeSupplier}
                      hidden={{ id: supplier.id, return_to: basePath }}
                      trigger={
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="h-4 w-4"
                        >
                          <path d="M3 6h18" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                          <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      }
                      triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                      triggerLabel={`Delete ${supplier.name}`}
                      title={`Remove ${supplier.name}?`}
                      description="Assets naming this supplier keep their reference; the Log keeps the record."
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
