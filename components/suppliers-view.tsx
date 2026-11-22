import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import SupplierFields from "@/components/supplier-fields";
import { removeSupplier } from "@/app/inv/suppliers/actions";
import type { Supplier } from "@/lib/types";

// The suppliers list, shared by the INV page (manage) and the PM tab
// (read-only: no add, no edit, no remove — the RLS allows INV writes only).
export default async function SuppliersView({
  error,
  canManage,
  basePath = "/inv/suppliers",
}: {
  error?: string;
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

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((supplier) => (
            <div key={supplier.id} className="relative">
              <DetailEditModal
                title={supplier.name}
                trigger={
                  <div className="card h-full transition-colors hover:border-brand">
                    <p className="truncate pr-8 text-sm font-medium text-ink">
                      {supplier.name}
                    </p>
                    {supplier.notes && (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {supplier.notes}
                      </p>
                    )}

                    <div className="mt-3 space-y-1">
                      {supplier.contacts.length === 0 ? (
                        <p className="text-xs text-muted">No contacts yet</p>
                      ) : (
                        <>
                          {supplier.contacts.slice(0, 2).map((contact, index) => (
                            <p key={index} className="truncate text-xs">
                              <span className="text-ink">
                                {contact.name ?? "—"}
                              </span>
                              {contact.role && (
                                <span className="text-muted"> · {contact.role}</span>
                              )}
                              {contact.phone && (
                                <span className="text-muted"> · {contact.phone}</span>
                              )}
                            </p>
                          ))}
                          {supplier.contacts.length > 2 && (
                            <p className="text-xs text-muted">
                              +{supplier.contacts.length - 2} more
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-3 text-xs">
                      {supplier.email && (
                        <a
                          href={`mailto:${supplier.email}`}
                          onClick={(event) => event.stopPropagation()}
                          className="text-brand hover:underline"
                        >
                          email
                        </a>
                      )}
                      {supplier.website && (
                        <a
                          href={supplier.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="text-brand hover:underline"
                        >
                          website
                        </a>
                      )}
                      {!supplier.email && !supplier.website && (
                        <span className="text-muted">—</span>
                      )}
                    </div>
                  </div>
                }
                detail={
                  <div className="space-y-4">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                        Contacts
                      </p>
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
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                          Email
                        </p>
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
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                          Website
                        </p>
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
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                          Notes
                        </p>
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
                <div className="absolute right-3 top-3">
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
                    triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/80 text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                    triggerLabel={`Delete ${supplier.name}`}
                    title={`Remove ${supplier.name}?`}
                    description="Assets naming this supplier keep their reference; the Log keeps the record."
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
