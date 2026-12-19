"use client";

import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useState } from "react";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal from "@/components/entity-modal";
import ClientFields from "@/components/client-fields";
import { removeClient, removeClients } from "@/app/pm/actions";
import { useAreaHref } from "@/components/use-area-href";
import type { Client } from "@/lib/types";
import { EyeIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

// Client rows with tick selection for a bulk delete, like the models table.
export default function ClientList({ clients }: { clients: Client[] }) {
  const areaLink = useAreaHref();
  const refreshHref = areaLink("/pm/clients");
  const [selected, setSelected] = useState<string[]>([]);

  const present = new Set(clients.map((client) => client.id));
  const chosen = selected.filter((id) => present.has(id));
  const allChosen = clients.length > 0 && chosen.length === clients.length;

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  return (
    <>
      {chosen.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">{chosen.length} selected</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm"
              type="button"
              onClick={() => setSelected([])}
              className="btn-small"
            >
              Clear
            </Button>
            <ConfirmAction
              action={removeClients}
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
              triggerLabel={`Delete ${chosen.length} selected clients`}
              title={`Delete ${chosen.length} client${chosen.length === 1 ? "" : "s"}?`}
              description="Removes the selected clients. Projects using them keep their job records with the client cleared; the Log keeps the history."
              confirmLabel="Delete clients"
            />
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <Table className="w-full table-fixed text-sm">
          <TableHeader className="border-b border-line">
            <TableRow>
              <TableHead className="th w-14">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={() =>
                    setSelected(allChosen ? [] : clients.map((c) => c.id))
                  }
                  aria-label="Select all clients"
                  className="h-4 w-4 accent-brand"
                  ref={(element) => {
                    if (element) {
                      element.indeterminate = chosen.length > 0 && !allChosen;
                    }
                  }}
                />
              </TableHead>
              <TableHead className="th">Client</TableHead>
              <TableHead className="th w-[22%]">Contacts</TableHead>
              <TableHead className="th w-[20%]">Email</TableHead>
              <TableHead className="th w-[9%]">Website</TableHead>
              <TableHead className="th w-24">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="row-divide">
            {clients.map((client) => {
              const detail = (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                      Contacts
                    </div>
                    {client.contacts.length === 0 ? (
                      <p className="muted mt-1 text-sm">—</p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {client.contacts.map((contact, index) => (
                          <li key={index} className="text-sm">
                            <span className="text-ink">{contact.name ?? "—"}</span>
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
                      <p className="mt-1 text-sm">
                        {client.email ? (
                          <a
                            href={`mailto:${client.email}`}
                            className="text-brand hover:underline"
                          >
                            {client.email}
                          </a>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                        Website
                      </div>
                      <p className="mt-1 text-sm">
                        {client.website ? (
                          <a
                            href={client.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand hover:underline"
                          >
                            {client.website.replace(/^https?:\/\//, "")}
                          </a>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </p>
                    </div>
                  </div>
                  {client.notes && (
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg>
                        Notes
                      </div>
                      <p className="mt-1 text-sm italic text-muted">{client.notes}</p>
                    </div>
                  )}
                </div>
              );

              return (
                <TableRow
                  key={client.id}
                  className="transition-colors hover:bg-row-hover"
                >
                  <TableCell className="td w-14">
                    <input
                      type="checkbox"
                      checked={chosen.includes(client.id)}
                      onChange={() => toggle(client.id)}
                      aria-label={`Select ${client.name}`}
                      className="h-4 w-4 accent-brand"
                    />
                  </TableCell>
                  <TableCell className="td font-medium text-ink">
                    <span className="block truncate">{client.name}</span>
                    {client.notes && (
                      <span className="mt-0.5 block truncate text-xs font-normal italic text-muted">
                        {client.notes}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="td truncate">
                    {client.contacts.length === 0
                      ? "—"
                      : client.contacts.map((c) => c.name ?? "—").join(", ")}
                  </TableCell>
                  <TableCell className="td truncate">{client.email ?? "—"}</TableCell>
                  <TableCell className="td truncate">{client.website ? "site" : "—"}</TableCell>
                  <TableCell className="td text-right whitespace-nowrap">
                    <DetailEditModal
                      wrapperClassName="contents"
                      buttonClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
                      title={client.name}
                      trigger={
                        <>
                          <EyeIcon />
                          <span className="sr-only">View {client.name}</span>
                        </>
                      }
                      detail={detail}
                      edit={<ClientFields client={client} />}
                    />
                    <ConfirmAction
                      action={removeClient}
                      hidden={{ id: client.id }}
                      trigger={<TrashIcon />}
                      triggerClassName="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
                      triggerLabel={`Delete ${client.name}`}
                      title={`Remove ${client.name}?`}
                      description="Projects using this client keep their job records; the Log keeps the client's history."
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
