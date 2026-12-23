import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import VenueFields from "@/components/venue-fields";
import { removeVenue } from "../actions";
import type { Venue } from "@/lib/types";
import { TrashIcon, PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";

export default async function VenuesPage() {
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = isPmLike(profile?.role);

  const { data: venues } = await fetchAllRows<Venue>((from, to) =>
    supabase
      .from("venues")
      .select("*")
      .order("name")
      .order("id")
      .range(from, to),
  );
  const venueRows = venues;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title mt-1">Venues</h1>
          <p className="muted mt-1">
            {venueRows.length} {venueRows.length === 1 ? "venue" : "venues"}
          </p>
        </div>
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

      {venueRows.length === 0 ? (
        <div className="card">
          <p className="muted">
            No venues yet. Add the places you keep going back to.
          </p>
        </div>
      ) : (
        <section className="card">
          <ul className="row-divide">
          {venueRows.map((venue) => (
            <li key={venue.id}>
              <DetailEditModal
                title={venue.name}
                trigger={
                  <div className="-mx-3 rounded-[var(--radius-popover)] px-3 py-2.5 transition-colors hover:bg-row-hover">
                    <p className="text-sm text-ink">
                      {venue.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {[
                        venue.address,
                        venue.contact,
                        venue.phone,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                    {(venue.passes_required || venue.ppe_required) && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {venue.passes_required && (
                          <Badge variant="secondary" className="badge bg-warning-soft text-warning">
                            passes required
                          </Badge>
                        )}
                        {venue.ppe_required && (
                          <Badge variant="secondary" className="badge bg-warning-soft text-warning">
                            PPE required
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                }
                detail={
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium text-muted">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0" /></svg>
                        Address
                      </div>
                      <p className="mt-1 text-sm text-ink">
                        {venue.address ?? "—"}
                      </p>
                    </div>
                    <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-muted">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg>
                          Contact
                        </div>
                        <p className="mt-1 text-sm text-ink">
                          {[venue.contact, venue.phone]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </p>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-muted">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0" /></svg>
                          Map
                        </div>
                        <p className="mt-1 text-sm">
                          {venue.gmap_url ? (
                            <a
                              href={venue.gmap_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-brand hover:underline"
                            >
                              Open in Google Maps
                            </a>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </p>
                      </div>
                    </div>
                    {(venue.passes_required || venue.ppe_required) && (
                      <div className="flex flex-wrap gap-2">
                        {venue.passes_required && (
                          <Badge variant="secondary" className="badge bg-warning-soft text-warning">
                            access passes required
                          </Badge>
                        )}
                        {venue.ppe_required && (
                          <Badge variant="secondary" className="badge bg-warning-soft text-warning">
                            safety PPE required
                          </Badge>
                        )}
                      </div>
                    )}
                    {venue.notes && (
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-muted">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg>
                          Notes
                        </div>
                        <p className="mt-1 text-sm italic text-muted">
                          {venue.notes}
                        </p>
                      </div>
                    )}
                  </div>
                }
                edit={<VenueFields venue={venue} />}
                actions={
                  isPM ? (
                    <ConfirmAction
                      action={removeVenue}
                      hidden={{ id: venue.id }}
                      trigger={
                        <TrashIcon />
                      }
                      triggerClassName="icon-action icon-action-danger"
                      triggerLabel={`Remove ${venue.name}`}
                      title={`Remove ${venue.name}?`}
                      description="Projects using this venue lose the link but keep their own address details."
                    />
                  ) : undefined
                }
              />
            </li>
          ))}
        </ul>
        </section>
      )}
    </div>
  );
}
