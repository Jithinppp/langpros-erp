import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import DetailGrid from "@/components/detail-grid";
import VenueFields from "@/components/venue-fields";
import { removeVenue } from "../actions";
import type { Venue } from "@/lib/types";
import { TrashIcon, PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

export default async function VenuesPage() {
  const supabase = await createServerClient();
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const profile = await getProfile();
  const isPM = isPmLike(profile?.role);

  const { data: venues } = await fetchAllRows<Venue>((from, to) =>
    supabase
      .from("venues")
      .select("*")
      .is("deleted_at", null)
      .order("name")
      .order("id")
      .range(from, to),
  );
  const venueRows = venues;

  const I = (d: string) => (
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
      <path d={d} />
    </svg>
  );
  const pin = "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0";
  const user = "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z";
  const note = "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title mt-1">Venues</h1>
          <p className="muted mt-1">
            {venueRows.length} {venueRows.length === 1 ? "venue" : "venues"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={areaLink("/pm/venues/archived")} className="btn-ghost">
            Archived
          </Link>
          {isPM && (
            <AddModal
              title="Add venue"
              trigger={
                <span className="btn-primary">
                  <PlusIcon /> Add venue
                </span>
              }
            >
              <VenueFields />
            </AddModal>
          )}
        </div>
      </div>

      {venueRows.length === 0 ? (
        <div className="card">
          <p className="muted">
            No venues yet. Add the places you keep going back to.
          </p>
        </div>
      ) : (
        <section className="card">
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[720px] table-fixed text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="th w-[26%]">Venue</TableHead>
                  <TableHead className="th w-[28%]">Address</TableHead>
                  <TableHead className="th w-[18%]">Contact</TableHead>
                  <TableHead className="th w-[20%]">Requirements</TableHead>
                  {isPM && (
                    <TableHead className="th w-20">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody className="row-divide">
                {venueRows.map((venue) => (
                  <TableRow key={venue.id} className="relative">
                    <TableCell className="td font-medium text-ink">
                      <DetailEditModal
                        wrapperClassName="contents"
                        buttonClassName="row-link"
                        title={venue.name}
                        trigger={
                          <span className="sr-only">Open {venue.name}</span>
                        }
                        detail={
                          <DetailGrid
                            columns={2}
                            rows={[
                              {
                                label: "Address",
                                value: venue.address ?? "—",
                                icon: I(pin),
                              },
                              {
                                label: "Contact",
                                value:
                                  [venue.contact, venue.phone]
                                    .filter(Boolean)
                                    .join(" · ") || "—",
                                icon: I(user),
                              },
                              {
                                label: "Map",
                                value: venue.gmap_url ? (
                                  <a
                                    href={venue.gmap_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-brand hover:underline"
                                  >
                                    Open in Google Maps
                                  </a>
                                ) : (
                                  "—"
                                ),
                                icon: I(pin),
                              },
                              ...(venue.passes_required || venue.ppe_required
                                ? [
                                    {
                                      label: "Requirements",
                                      value: (
                                        <div className="flex flex-wrap gap-2">
                                          {venue.passes_required && (
                                            <Badge
                                              variant="secondary"
                                              className="badge bg-warning-soft text-warning"
                                            >
                                              passes required
                                            </Badge>
                                          )}
                                          {venue.ppe_required && (
                                            <Badge
                                              variant="secondary"
                                              className="badge bg-warning-soft text-warning"
                                            >
                                              PPE required
                                            </Badge>
                                          )}
                                        </div>
                                      ),
                                    },
                                  ]
                                : []),
                              ...(venue.notes
                                ? [
                                    {
                                      label: "Notes",
                                      value: (
                                        <span className="italic text-muted">
                                          {venue.notes}
                                        </span>
                                      ),
                                      icon: I(note),
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        }
                        edit={<VenueFields venue={venue} />}
                        actions={
                          isPM ? (
                            <ConfirmAction
                              action={removeVenue}
                              hidden={{ id: venue.id }}
                              trigger={<TrashIcon />}
                              triggerClassName="icon-action icon-action-danger"
                              triggerLabel={`Archive ${venue.name}`}
                              title={`Archive ${venue.name}?`}
                              description="Archives the venue. Existing projects keep their history."
                              confirmLabel="Archive venue"
                            />
                          ) : undefined
                        }
                      />
                      <span className="block truncate">{venue.name}</span>
                      {venue.notes && (
                        <span className="mt-0.5 block truncate text-xs font-normal italic text-muted">
                          {venue.notes}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="td truncate">
                      {venue.address ?? "—"}
                    </TableCell>
                    <TableCell className="td truncate">
                      {[venue.contact, venue.phone]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </TableCell>
                    <TableCell className="td">
                      {venue.passes_required || venue.ppe_required ? (
                        <div className="flex flex-wrap gap-1.5">
                          {venue.passes_required && (
                            <Badge
                              variant="secondary"
                              className="badge bg-warning-soft text-warning"
                            >
                              passes required
                            </Badge>
                          )}
                          {venue.ppe_required && (
                            <Badge
                              variant="secondary"
                              className="badge bg-warning-soft text-warning"
                            >
                              PPE required
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </TableCell>
                    {isPM && (
                      <TableCell className="td text-right whitespace-nowrap">
                        <ConfirmAction
                          action={removeVenue}
                          hidden={{ id: venue.id }}
                          trigger={<TrashIcon />}
                          triggerClassName="icon-action icon-action-danger"
                          triggerLabel={`Archive ${venue.name}`}
                          title={`Archive ${venue.name}?`}
                          description="Archives the venue. Existing projects keep their history."
                          confirmLabel="Archive venue"
                        />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </div>
  );
}
