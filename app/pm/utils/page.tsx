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

export default async function UtilsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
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

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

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
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Code
                          </p>
                          <p className="mt-1 font-mono text-sm text-ink">
                            {type.code ?? "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Description
                          </p>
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
                          trigger="✕"
                          triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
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
                          {venue.gmap_url && (
                            <a
                              href={venue.gmap_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(event) => event.stopPropagation()}
                              className="ml-2 text-xs font-medium text-brand hover:underline"
                            >
                              map
                            </a>
                          )}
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
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Address
                          </p>
                          <p className="mt-1 text-sm text-ink">
                            {venue.address ?? "—"}
                          </p>
                        </div>
                        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                          <div>
                            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                              Contact
                            </p>
                            <p className="mt-1 text-sm text-ink">
                              {[venue.contact, venue.phone]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                              Map
                            </p>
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
                            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                              Notes
                            </p>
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
                          trigger="✕"
                          triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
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
