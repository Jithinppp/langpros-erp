"use client";

import { useState } from "react";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal from "@/components/entity-modal";
import SupplierFields from "@/components/supplier-fields";
import { removeSupplier, removeSuppliers } from "@/app/inv/suppliers/actions";
import { useAreaHref } from "@/components/use-area-href";
import type { Supplier } from "@/lib/types";
import { TrashIcon } from "@/components/icons";

// Supplier rows with tick selection for a bulk delete, like the models table.
export default function SupplierList({
  suppliers,
  canManage,
  basePath,
}: {
  suppliers: Supplier[];
  canManage: boolean;
  basePath: string;
}) {
  const areaLink = useAreaHref();
  const refreshHref = areaLink(basePath);
  const [selected, setSelected] = useState<string[]>([]);

  const present = new Set(suppliers.map((supplier) => supplier.id));
  const chosen = selected.filter((id) => present.has(id));
  const allChosen = suppliers.length > 0 && chosen.length === suppliers.length;

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  const gridCols = canManage
    ? "grid-cols-[2rem_1.3fr_1fr_0.8fr_0.4fr_4.5rem]"
    : "grid-cols-[1.3fr_1fr_0.8fr_0.4fr_4.5rem]";

  return (
    <div className="min-w-[720px]">
      {canManage && chosen.length > 0 && (
        <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">{chosen.length} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected([])}
              className="btn-small"
            >
              Clear
            </button>
            <ConfirmAction
              action={removeSuppliers}
              toast="removed"
              refreshHref={refreshHref}
              hidden={{ ids: chosen.join(",") }}
              trigger={
                <>
                  <TrashIcon />
                  Delete selected
                </>
              }
              triggerClassName="btn-small"
              triggerLabel={`Delete ${chosen.length} selected suppliers`}
              title={`Delete ${chosen.length} supplier${chosen.length === 1 ? "" : "s"}?`}
              description="Removes the selected suppliers. Assets and sub-rents keep their records with the supplier link cleared; the Log keeps the history."
              confirmLabel="Delete suppliers"
            />
          </div>
        </div>
      )}

      <div className={`grid ${gridCols} items-center text-sm`}>
        {canManage && (
          <span className="flex items-center justify-center py-3">
            <input
              type="checkbox"
              checked={allChosen}
              onChange={() =>
                setSelected(allChosen ? [] : suppliers.map((s) => s.id))
              }
              aria-label="Select all suppliers"
              className="h-4 w-4 accent-brand"
              ref={(element) => {
                if (element) {
                  element.indeterminate = chosen.length > 0 && !allChosen;
                }
              }}
            />
          </span>
        )}
        <span className="px-4 py-3 font-medium text-muted">Supplier</span>
        <span className="px-4 py-3 font-medium text-muted">Contacts</span>
        <span className="px-4 py-3 font-medium text-muted">Email</span>
        <span className="px-4 py-3 font-medium text-muted">Website</span>
        {canManage && <span className="px-3" />}
      </div>

      {suppliers.map((supplier) => (
        <div
          key={supplier.id}
          className={`grid ${gridCols} items-center border-t border-line`}
        >
          {canManage && (
            <span className="flex items-center justify-center">
              <input
                type="checkbox"
                checked={chosen.includes(supplier.id)}
                onChange={() => toggle(supplier.id)}
                aria-label={`Select ${supplier.name}`}
                className="h-4 w-4 accent-brand"
              />
            </span>
          )}
          <DetailEditModal
            wrapperClassName="contents"
            triggerClassName="col-span-4"
            title={supplier.name}
            trigger={
              <div className="grid grid-cols-[1.3fr_1fr_0.8fr_0.4fr] items-center transition-colors hover:bg-soft/70">
                <div className="min-w-0 px-4 py-3">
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
            edit={canManage ? <SupplierFields supplier={supplier} /> : undefined}
          />
          {canManage && (
            <div className="flex items-center justify-end py-2 pr-4">
              <ConfirmAction
                action={removeSupplier}
                hidden={{ id: supplier.id, return_to: basePath }}
                trigger={<TrashIcon />}
                triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
                triggerLabel={`Delete ${supplier.name}`}
                title={`Remove ${supplier.name}?`}
                description="Assets naming this supplier keep their reference; the Log keeps the record."
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
