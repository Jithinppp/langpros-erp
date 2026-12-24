// Availability math, kept pure so it can be tested without the database.

import { holdWindow, windowsOverlap, type HoldWindow } from "./schedule";
import type { ProjectStatus } from "./types";

export type AvailabilityProject = {
  id: string;
  jobId: string;
  status: string;
  eventName: string | null;
  eventStartDate: string | null;
  eventEndDate: string | null;
  loadIn: string | null;
  loadOut: string | null;
  venueName: string | null;
  hallName: string | null;
  address: string | null;
  city: string | null;
  clientName: string | null;
  pmName: string | null;
  crew: string[];
};

export type AvailabilityClaim = {
  projectId: string;
  jobId: string;
  eventName: string | null;
  loadIn: string | null;
  loadOut: string | null;
  quantity: number;
  /** Filled for the Availability page hover card. */
  project?: AvailabilityProject | null;
};

export type ClaimProjectRow = {
  id: string;
  job_id: string;
  event_name: string | null;
  status: ProjectStatus | string;
  load_in_date: string | null;
  load_out_date: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  deleted_at?: string | null;
};

export type ClaimSourceRow = {
  quantity: number;
  projects: ClaimProjectRow | null;
};

export type ClaimKey = "asset_id" | "model_id" | "case_id";

export type KeyedClaimRow = ClaimSourceRow & {
  asset_id?: string | null;
  model_id?: string | null;
  case_id?: string | null;
};

export function isHoldingStatus(status: ProjectStatus | string): boolean {
  return status !== "completed" && status !== "cancelled";
}

export function claimMatchesWindow(row: ClaimSourceRow, window: HoldWindow): boolean {
  const project = row.projects;
  if (!project || project.deleted_at || !isHoldingStatus(project.status)) {
    return false;
  }
  const other = holdWindow(project);
  return windowsOverlap(window.start, window.end, other.start, other.end);
}

export function summarizeClaims(
  rows: ClaimSourceRow[],
  window: HoldWindow,
): AvailabilityClaim[] {
  const byJob = new Map<string, AvailabilityClaim>();
  for (const row of rows) {
    const project = row.projects;
    if (!project || !claimMatchesWindow(row, window)) continue;
    const existing = byJob.get(project.job_id);
    if (existing) {
      existing.quantity += row.quantity;
    } else {
      const dates = holdWindow(project);
      byJob.set(project.job_id, {
        projectId: project.id,
        jobId: project.job_id,
        eventName: project.event_name,
        loadIn: dates.start,
        loadOut: dates.end,
        quantity: row.quantity,
      });
    }
  }
  return [...byJob.values()];
}

export function mergeClaims(...groups: AvailabilityClaim[][]): AvailabilityClaim[] {
  const byJob = new Map<string, AvailabilityClaim>();
  for (const group of groups) {
    for (const claim of group) {
      const existing = byJob.get(claim.jobId);
      if (existing) {
        existing.quantity += claim.quantity;
      } else {
        byJob.set(claim.jobId, { ...claim });
      }
    }
  }
  return [...byJob.values()];
}

export function groupClaimsByKey(
  rows: KeyedClaimRow[],
  key: ClaimKey,
  window: HoldWindow,
): Map<string, AvailabilityClaim[]> {
  const groups = new Map<string, ClaimSourceRow[]>();
  for (const row of rows) {
    const id = row[key];
    if (id == null) continue;
    const list = groups.get(id);
    if (list) list.push(row);
    else groups.set(id, [row]);
  }
  const result = new Map<string, AvailabilityClaim[]>();
  for (const [id, group] of groups) result.set(id, summarizeClaims(group, window));
  return result;
}

export function claimedQuantity(claims: AvailabilityClaim[]): number {
  return claims.reduce((sum, claim) => sum + claim.quantity, 0);
}

export function claimBreakdown(claims: AvailabilityClaim[]): string {
  return claims.map((claim) => `${claim.quantity} on ${claim.jobId}`).join(", ");
}

export function projectFree(totalBookable: number, claimedElsewhere: number): number {
  return Math.max(0, totalBookable - claimedElsewhere);
}

export function addableFree(
  totalBookable: number,
  claimedElsewhere: number,
  ownAllocated: number,
): number {
  return Math.max(0, totalBookable - claimedElsewhere - ownAllocated);
}

// What is left for the period. Broken/lost/retired stock never counts. When
// the period includes today, units that are out right now also cannot be
// booked — but they may already be in the claims, so take the larger of the
// two rather than subtracting both.
export function freeStock(
  total: number,
  unavailable: number,
  claimed: number,
  outNow: number,
  includesToday: boolean,
): number {
  return total - unavailable - Math.max(claimed, includesToday ? outNow : 0);
}

// The largest quantity claimed at the same moment inside a period. Sequential
// jobs in the same period reuse the same stock, so summing them would invent a
// shortage; overlapping jobs still add up (touching endpoints clash too).
export function peakClaims(
  claims: AvailabilityClaim[],
  window: { start: string; end: string },
): number {
  if (claims.length === 0) return 0;
  const windowStart = Date.parse(window.start);
  const windowEnd = Date.parse(window.end);
  if (Number.isNaN(windowStart) || Number.isNaN(windowEnd)) return 0;
  const events: { at: number; delta: number }[] = [];
  for (const claim of claims) {
    const parsedStart = claim.loadIn ? Date.parse(claim.loadIn) : windowStart;
    const parsedEnd = claim.loadOut ? Date.parse(claim.loadOut) : windowEnd;
    const start = Math.max(windowStart, Number.isNaN(parsedStart) ? windowStart : parsedStart);
    const end = Math.min(windowEnd, Number.isNaN(parsedEnd) ? windowEnd : parsedEnd);
    if (end < start) continue;
    events.push({ at: start, delta: claim.quantity });
    // Include the end moment so a job ending when another starts still clashes.
    events.push({ at: end + 1, delta: -claim.quantity });
  }
  events.sort((a, b) => a.at - b.at || b.delta - a.delta);
  let current = 0;
  let peak = 0;
  for (const event of events) {
    current += event.delta;
    if (current > peak) peak = current;
  }
  return peak;
}
