import Link from "next/link";
import { formatWhen } from "@/lib/when";
import type { ProjectStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

type PastEvent = {
  id: string;
  job_id: string;
  event_name: string | null;
  status: ProjectStatus;
  load_in_date: string | null;
  load_out_date: string | null;
  clients: { name: string | null } | null;
};

// Dashboard notice for events whose load-out has gone by but that are still
// active, so they do not sit open forever.
export default function PastEventsAlert({
  events,
  total,
  projectBase,
  listHref,
}: {
  events: PastEvent[];
  total: number;
  projectBase: string;
  listHref: string;
}) {
  if (events.length === 0) return null;

  return (
    <section
      aria-label="Past events not closed"
      className="rounded-[28px] bg-warning-soft p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="card-title">
          {total} past event{total === 1 ? "" : "s"} not closed
        </h2>
        <Link
          href={listHref}
          className="text-[13px] font-medium text-ink underline decoration-ink/30 underline-offset-[3px] hover:decoration-ink"
        >
          All projects
        </Link>
      </div>
      <p className="mt-1 text-sm text-ink">
        {total === 1 ? "This event is" : "These events are"} past the load-out
        date but still active — open {total === 1 ? "it" : "each one"} and mark
        it completed.
      </p>

      <ul className="row-divide mt-3">
        {events.map((project) => (
          <li
            key={project.id}
            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
          >
            <div className="min-w-0">
              <Link
                href={`${projectBase}/${project.id}`}
                className="font-mono text-[13px] font-medium text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink"
              >
                {project.job_id}
              </Link>
              <span className="text-ink">
                {" "}
                {[project.clients?.name, project.event_name]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </span>
              <p className="mt-0.5 text-xs text-ink">
                {formatWhen(project.load_in_date) ?? "?"} →{" "}
                {formatWhen(project.load_out_date) ?? "?"}
              </p>
            </div>
            <Badge variant="secondary" className="badge bg-white text-warning">past load-out</Badge>
          </li>
        ))}
      </ul>
      {total > events.length && (
        <p className="mt-2 text-xs text-ink">
          Showing {events.length} of {total}.
        </p>
      )}
    </section>
  );
}
