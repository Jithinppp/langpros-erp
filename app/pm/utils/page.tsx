import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import TypeFields from "@/components/type-fields";
import VenueFields from "@/components/venue-fields";
import {
  removeProjectType,
  removeVenue,
} from "../actions";
import type { ProjectType, Venue } from "@/lib/types";

const PLUS = (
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
);

export default async function UtilsPage() {
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = profile?.role === "PM";

  const [{ data: types }, { data: venues }] = await Promise.all([
    supabase
      .from("project_types")
      .select("id, name, code, description")
      .order("name"),
    supabase.from("venues").select("*").order("name"),
  ]);
  const typeRows = (types ?? []) as ProjectType[];
  const venueRows = (venues ?? []) as Venue[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">Utils</h1>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Project types ------------------------------------------------ */}
        <section className="card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title">
              Project types
              <span className="badge ml-2 bg-page text-muted">
                {typeRows.length}
              </span>
            </h2>
            {isPM && (
              <AddModal
                title="Add project type"
                trigger={
                  <span className="btn-ghost">
                    {PLUS} Add type
                  </span>
                }
              >
                <TypeFields />
              </AddModal>
            )}
          </div>

          {typeRows.length === 0 ? (
            <p className="muted mt-4">
              No types yet — add SI, RSI, dry hire, AV…
            </p>
          ) : (
            <ul className="row-divide mt-4">
              {typeRows.map((type) => (
                <li key={type.id}>
                  <DetailEditModal
                    title={type.name}
                    trigger={
                      <div className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-soft/70">
                        <div className="min-w-0">
                          <p className="text-sm text-ink">
                            {type.name}
                            {type.code && (
                              <span className="badge ml-2 bg-page font-mono text-muted">
                                {type.code}
                              </span>
                            )}
                          </p>
                          {type.description && (
                            <p className="mt-0.5 truncate text-xs text-muted">
                              {type.description}
                            </p>
                          )}
                        </div>
                      </div>
                    }
                    detail={
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01" /></svg>
                            Code
                          </div>
                          <p className="mt-1 font-mono text-sm text-ink">
                            {type.code ?? "—"}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg>
                            Description
                          </div>
                          <p className="mt-1 text-sm text-ink">
                            {type.description ?? "—"}
                          </p>
                        </div>
                      </div>
                    }
                    edit={<TypeFields type={type} />}
                    actions={
                      isPM ? (
                        <ConfirmAction
                          action={removeProjectType}
                          hidden={{ id: type.id }}
                          trigger={
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
                              <path d="M3 6h18" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                            </svg>
                          }
                          triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                          triggerLabel={`Remove ${type.name}`}
                          title={`Remove ${type.name}?`}
                          description="Projects using this type block the removal."
                        />
                      ) : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Venues -------------------------------------------------------- */}
        <section className="card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title">
              Venues
              <span className="badge ml-2 bg-page text-muted">
                {venueRows.length}
              </span>
            </h2>
            {isPM && (
              <AddModal
                title="Add venue"
                trigger={
                  <span className="btn-ghost">
                    {PLUS} Add venue
                  </span>
                }
              >
                <VenueFields />
              </AddModal>
            )}
          </div>

          {venueRows.length === 0 ? (
            <p className="muted mt-4">
              No venues yet — add the places you keep going back to.
            </p>
          ) : (
            <ul className="row-divide mt-4">
              {venueRows.map((venue) => (
                <li key={venue.id}>
                  <DetailEditModal
                    title={venue.name}
                    trigger={
                      <div className="py-2.5 transition-colors hover:bg-soft/70">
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
                              <span className="badge bg-amber-50 text-amber-700">
                                passes required
                              </span>
                            )}
                            {venue.ppe_required && (
                              <span className="badge bg-amber-50 text-amber-700">
                                PPE required
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    }
                    detail={
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0" /></svg>
                            Address
                          </div>
                          <p className="mt-1 text-sm text-ink">
                            {venue.address ?? "—"}
                          </p>
                        </div>
                        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                          <div>
                            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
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
                            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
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
                              <span className="badge bg-amber-50 text-amber-700">
                                access passes required
                              </span>
                            )}
                            {venue.ppe_required && (
                              <span className="badge bg-amber-50 text-amber-700">
                                safety PPE required
                              </span>
                            )}
                          </div>
                        )}
                        {venue.notes && (
                          <div>
                            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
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
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
                              <path d="M3 6h18" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                            </svg>
                          }
                          triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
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
          )}
        </section>
      </div>
    </div>
  );
}
