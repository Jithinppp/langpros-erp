"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import type { AvailabilityClaim } from "@/lib/availability";
import type { ProjectStatus } from "@/lib/types";
import { STATUS_STYLES } from "@/lib/project-status";
import { formatWhen } from "@/lib/when";

// A claim's job id with a hover card showing the project's details without
// leaving Availability.
export default function AvailabilityClaimLink({
  claim,
  href,
}: {
  claim: AvailabilityClaim;
  href?: string;
}) {
  const project = claim.project;
  const showDates =
    project?.eventStartDate && project?.eventEndDate
      ? project.eventStartDate.slice(0, 10) === project.eventEndDate.slice(0, 10)
        ? formatWhen(project.eventStartDate)
        : `${formatWhen(project.eventStartDate)} → ${formatWhen(project.eventEndDate)}`
      : formatWhen(project?.eventStartDate ?? project?.eventEndDate ?? null);
  const loadIn = project?.loadIn ?? claim.loadIn;
  const loadOut = project?.loadOut ?? claim.loadOut;
  const statusStyle = project?.status
    ? (STATUS_STYLES[project.status as ProjectStatus] ?? "bg-page text-muted")
    : null;

  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>
        {href ? (
          <Link
            href={href}
            className="cursor-help rounded-sm font-mono font-medium text-brand underline-offset-2 outline-none hover:underline focus-visible:underline"
          >
            {claim.jobId}
          </Link>
        ) : (
          <span
            tabIndex={0}
            className="cursor-help rounded-sm font-mono font-medium text-brand underline-offset-2 outline-none hover:underline focus-visible:underline"
          >
            {claim.jobId}
          </span>
        )}
      </HoverCardTrigger>
      <HoverCardContent side="right" align="start">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="font-mono text-[13px] font-medium text-ink">
            {claim.jobId}
          </span>
          {project?.status && statusStyle && (
            <Badge variant="secondary" className={`badge ${statusStyle}`}>
              {project.status.replace("_", " ")}
            </Badge>
          )}
          <Badge
            variant="secondary"
            className="badge bg-info-soft text-info"
          >
            ×{claim.quantity} on this job
          </Badge>
        </div>

        {(project?.clientName || project?.eventName) && (
          <p className="mt-3 text-sm font-medium text-ink">
            {[project?.clientName, project?.eventName]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}

        <div className="mt-2 space-y-1 text-xs text-muted">
          {(loadIn || loadOut) && (
            <p>
              <span className="font-medium text-ink">Load in/out:</span>{" "}
              {formatWhen(loadIn) ?? "?"} → {formatWhen(loadOut) ?? "?"}
            </p>
          )}
          {showDates && (
            <p>
              <span className="font-medium text-ink">Show:</span> {showDates}
            </p>
          )}
          {(project?.venueName || project?.hallName) && (
            <p>
              <span className="font-medium text-ink">Venue:</span>{" "}
              {[project?.venueName, project?.hallName]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {(project?.address || project?.city) && (
            <p>
              <span className="font-medium text-ink">Address:</span>{" "}
              {[project?.address, project?.city].filter(Boolean).join(", ")}
            </p>
          )}
          {(project?.pmName || (project?.crew?.length ?? 0) > 0) && (
            <p>
              {project?.pmName ? `PM ${project.pmName}` : ""}
              {project?.pmName && project?.crew?.length ? " · " : ""}
              {project?.crew?.length ? `Crew ${project.crew.join(", ")}` : ""}
            </p>
          )}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
