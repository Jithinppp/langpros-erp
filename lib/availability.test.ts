import { describe, it, expect } from "vitest";
import {
  freeStock,
  isHoldingStatus,
  summarizeClaims,
  mergeClaims,
  groupClaimsByKey,
  claimedQuantity,
  claimBreakdown,
  projectFree,
  addableFree,
  peakClaims,
  type ClaimProjectRow,
  type ClaimSourceRow,
  type KeyedClaimRow,
} from "./availability";

const project = (overrides: Partial<ClaimProjectRow> = {}): ClaimProjectRow => ({
  id: "proj-a",
  job_id: "JOB-A",
  event_name: "Annual Gala",
  status: "confirmed",
  load_in_date: "2026-11-01",
  load_out_date: "2026-11-05",
  event_start_date: "2026-11-02",
  event_end_date: "2026-11-03",
  ...overrides,
});

const row = (
  quantity: number,
  overrides: Partial<ClaimProjectRow> = {},
): ClaimSourceRow => ({ quantity, projects: project(overrides) });

const window = { start: "2026-11-03", end: "2026-11-04" };

describe("freeStock", () => {
  it("removes broken, lost and retired units from stock", () => {
    expect(freeStock(10, 3, 2, 0, false)).toBe(5);
  });

  it("counts a claim once, not again as out-now", () => {
    // 4 claimed, 2 of them physically out: still only 4 committed.
    expect(freeStock(10, 0, 4, 2, true)).toBe(6);
  });

  it("subtracts units that are out now when the period includes today", () => {
    // Overdue checkout on a project whose window no longer overlaps: no claim.
    expect(freeStock(10, 0, 0, 3, true)).toBe(7);
  });

  it("ignores out-now units for a period that does not include today", () => {
    expect(freeStock(10, 0, 0, 3, false)).toBe(10);
  });

  it("goes negative when the plan is short", () => {
    expect(freeStock(2, 0, 5, 0, false)).toBe(-3);
  });
});

describe("isHoldingStatus", () => {
  it("is false for completed and cancelled", () => {
    expect(isHoldingStatus("completed")).toBe(false);
    expect(isHoldingStatus("cancelled")).toBe(false);
  });

  it("is true for draft, confirmed, prep and on_site", () => {
    expect(isHoldingStatus("draft")).toBe(true);
    expect(isHoldingStatus("confirmed")).toBe(true);
    expect(isHoldingStatus("prep")).toBe(true);
    expect(isHoldingStatus("on_site")).toBe(true);
  });
});

describe("deleted projects", () => {
  it("do not hold gear after soft delete", () => {
    expect(
      summarizeClaims(
        [
          row(4, { job_id: "JOB-DELETED", deleted_at: "2026-12-01T00:00:00Z" }),
          row(1, { job_id: "JOB-LIVE" }),
        ],
        window,
      ),
    ).toEqual([
      {
        projectId: "proj-a",
        jobId: "JOB-LIVE",
        eventName: "Annual Gala",
        loadIn: "2026-11-01",
        loadOut: "2026-11-05",
        quantity: 1,
      },
    ]);
  });
});

describe("summarizeClaims", () => {
  it("ignores null projects, completed and cancelled projects, and non-overlapping windows", () => {
    expect(
      summarizeClaims(
        [
          { quantity: 1, projects: null },
          row(2, { job_id: "JOB-COMPLETED", status: "completed" }),
          row(2, { job_id: "JOB-CANCELLED", status: "cancelled" }),
          row(2, {
            job_id: "JOB-PAST",
            load_in_date: "2026-10-01",
            load_out_date: "2026-10-05",
          }),
        ],
        window,
      ),
    ).toEqual([]);
  });

  it("groups rows of the same job into one claim and sums quantities", () => {
    expect(
      summarizeClaims(
        [
          row(2, { job_id: "JOB-A" }),
          row(1, {
            id: "proj-b",
            job_id: "JOB-B",
            event_name: "Winter Show",
            load_in_date: "2026-11-03",
            load_out_date: "2026-11-06",
          }),
          row(3, { job_id: "JOB-A" }),
        ],
        window,
      ),
    ).toEqual([
      {
        projectId: "proj-a",
        jobId: "JOB-A",
        eventName: "Annual Gala",
        loadIn: "2026-11-01",
        loadOut: "2026-11-05",
        quantity: 5,
      },
      {
        projectId: "proj-b",
        jobId: "JOB-B",
        eventName: "Winter Show",
        loadIn: "2026-11-03",
        loadOut: "2026-11-06",
        quantity: 1,
      },
    ]);
  });

  it("honours event-date fallback on a claim project", () => {
    expect(
      summarizeClaims(
        [
          row(2, {
            id: "proj-event",
            job_id: "JOB-EVENT",
            event_name: null,
            load_in_date: null,
            load_out_date: null,
            event_start_date: "2026-11-04",
            event_end_date: "2026-11-06",
          }),
          row(2, {
            job_id: "JOB-EVENT-PAST",
            load_in_date: null,
            load_out_date: null,
            event_start_date: "2026-10-01",
            event_end_date: "2026-10-02",
          }),
        ],
        window,
      ),
    ).toEqual([
      {
        projectId: "proj-event",
        jobId: "JOB-EVENT",
        eventName: null,
        loadIn: "2026-11-04",
        loadOut: "2026-11-06",
        quantity: 2,
      },
    ]);
  });
});

describe("mergeClaims", () => {
  it("combines same-job claims across lists and leaves different jobs separate", () => {
    const a = {
      projectId: "proj-a",
      jobId: "JOB-A",
      eventName: "Annual Gala",
      loadIn: "2026-11-01",
      loadOut: "2026-11-05",
      quantity: 1,
    };
    const b = {
      projectId: "proj-b",
      jobId: "JOB-B",
      eventName: "Winter Show",
      loadIn: "2026-11-02",
      loadOut: "2026-11-06",
      quantity: 4,
    };
    const a2 = {
      projectId: "proj-a",
      jobId: "JOB-A",
      eventName: "Annual Gala",
      loadIn: "2026-11-09",
      loadOut: "2026-11-10",
      quantity: 2,
    };
    expect(mergeClaims([a, b], [a2], [])).toEqual([
      {
        projectId: "proj-a",
        jobId: "JOB-A",
        eventName: "Annual Gala",
        loadIn: "2026-11-01",
        loadOut: "2026-11-05",
        quantity: 3,
      },
      {
        projectId: "proj-b",
        jobId: "JOB-B",
        eventName: "Winter Show",
        loadIn: "2026-11-02",
        loadOut: "2026-11-06",
        quantity: 4,
      },
    ]);
  });
});

describe("groupClaimsByKey", () => {
  it("groups by asset_id or model_id and skips null keys", () => {
    const rows: KeyedClaimRow[] = [
      { ...row(2, { job_id: "JOB-A" }), asset_id: "asset-1", model_id: "model-1" },
      {
        ...row(1, { id: "proj-b", job_id: "JOB-B", event_name: "Winter Show" }),
        asset_id: "asset-1",
        model_id: "model-2",
      },
      { ...row(3, { job_id: "JOB-A" }), asset_id: "asset-2", model_id: "model-1" },
      { ...row(4, { job_id: "JOB-C" }), asset_id: null, model_id: null },
    ];
    const byAsset = groupClaimsByKey(rows, "asset_id", window);
    expect(byAsset.get("asset-1")).toEqual([
      {
        projectId: "proj-a",
        jobId: "JOB-A",
        eventName: "Annual Gala",
        loadIn: "2026-11-01",
        loadOut: "2026-11-05",
        quantity: 2,
      },
      {
        projectId: "proj-b",
        jobId: "JOB-B",
        eventName: "Winter Show",
        loadIn: "2026-11-01",
        loadOut: "2026-11-05",
        quantity: 1,
      },
    ]);
    expect(byAsset.get("asset-2")?.map((c) => c.quantity)).toEqual([3]);
    expect(byAsset.size).toBe(2);

    const byModel = groupClaimsByKey(rows, "model_id", window);
    expect(byModel.get("model-1")?.map((c) => [c.jobId, c.quantity])).toEqual([["JOB-A", 5]]);
    expect(byModel.get("model-2")?.map((c) => [c.jobId, c.quantity])).toEqual([["JOB-B", 1]]);
    expect(byModel.size).toBe(2);
  });

  it("returns an empty map for an empty row list", () => {
    expect(groupClaimsByKey([], "asset_id", window).size).toBe(0);
  });
});

describe("claimedQuantity and claimBreakdown", () => {
  it("sums quantities and formats the breakdown", () => {
    const claims = [
      {
        projectId: "proj-a",
        jobId: "JOB-A",
        eventName: "Annual Gala",
        loadIn: null,
        loadOut: null,
        quantity: 2,
      },
      {
        projectId: "proj-b",
        jobId: "JOB-B",
        eventName: "Winter Show",
        loadIn: null,
        loadOut: null,
        quantity: 1,
      },
    ];
    expect(claimedQuantity(claims)).toBe(3);
    expect(claimedQuantity([])).toBe(0);
    expect(claimBreakdown(claims)).toBe("2 on JOB-A, 1 on JOB-B");
    expect(claimBreakdown([])).toBe("");
  });
});

describe("projectFree and addableFree", () => {
  it("projectFree clamps at zero", () => {
    expect(projectFree(3, 2)).toBe(1);
    expect(projectFree(3, 5)).toBe(0);
  });

  it("addableFree also subtracts own allocation and clamps at zero", () => {
    expect(addableFree(3, 1, 1)).toBe(1);
    expect(addableFree(3, 4, 1)).toBe(0);
  });
});

describe("peakClaims", () => {
  const claim = (jobId: string, loadIn: string | null, loadOut: string | null, quantity: number) => ({
    projectId: `proj-${jobId}`,
    jobId,
    eventName: null,
    loadIn,
    loadOut,
    quantity,
  });
  const period = { start: "2026-12-23T00:00", end: "2027-01-22T23:59" };

  it("does not add sequential jobs in the same period", () => {
    expect(
      peakClaims(
        [
          claim("A", "2026-12-22T21:22:00", "2026-12-25T12:22:00", 10),
          claim("B", "2027-01-06T18:00:00", "2027-01-10T23:00:00", 50),
        ],
        period,
      ),
    ).toBe(50);
  });

  it("adds up claims that overlap in time", () => {
    expect(
      peakClaims(
        [
          claim("A", "2026-12-22T21:22:00", "2026-12-25T12:22:00", 10),
          claim("B", "2026-12-25T12:22:00", "2026-12-28T12:22:00", 50),
        ],
        period,
      ),
    ).toBe(60);
  });

  it("treats jobs with no dates as holding the whole period", () => {
    expect(
      peakClaims([claim("A", null, null, 5), claim("B", null, null, 7)], period),
    ).toBe(12);
  });
});
