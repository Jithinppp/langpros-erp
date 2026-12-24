import { describe, it, expect } from "vitest";
import { windowsOverlap, validateProjectDates, holdWindow , projectDateBounds } from "./schedule";

describe("windowsOverlap", () => {
  it("overlaps when ranges cross", () => {
    expect(windowsOverlap("2026-11-01", "2026-11-05", "2026-11-04", "2026-11-10")).toBe(true);
  });

  it("treats touching dates as overlapping", () => {
    expect(windowsOverlap("2026-11-01", "2026-11-05", "2026-11-05", "2026-11-09")).toBe(true);
    expect(windowsOverlap("2026-11-01", "2026-11-05", "2026-10-28", "2026-11-01")).toBe(true);
  });

  it("does not overlap disjoint ranges", () => {
    expect(windowsOverlap("2026-11-01", "2026-11-05", "2026-11-06", "2026-11-09")).toBe(false);
  });

  it("collapses a missing out date to a single-day window", () => {
    expect(windowsOverlap("2026-11-05", null, "2026-11-01", "2026-11-09")).toBe(true);
    expect(windowsOverlap("2026-11-05", null, "2026-11-06", "2026-11-09")).toBe(false);
  });

  it("collapses a missing in date to a single-day window", () => {
    expect(windowsOverlap(null, "2026-11-05", "2026-11-05", "2026-11-06")).toBe(true);
  });

  it("treats a project with no dates as conflicting with every window", () => {
    expect(windowsOverlap(null, null, "2026-11-01", "2026-11-09")).toBe(true);
    expect(windowsOverlap("2026-11-01", "2026-11-09", null, null)).toBe(true);
    expect(windowsOverlap(null, null, null, null)).toBe(true);
  });
});

describe("holdWindow", () => {
  it("uses load dates when present", () => {
    expect(
      holdWindow({
        load_in_date: "2026-11-01",
        load_out_date: "2026-11-05",
        event_start_date: "2026-11-02",
        event_end_date: "2026-11-03",
      }),
    ).toEqual({ start: "2026-11-01", end: "2026-11-05" });
  });

  it("falls back to event dates independently when a load date is missing", () => {
    expect(
      holdWindow({
        load_in_date: null,
        load_out_date: "2026-11-05",
        event_start_date: "2026-11-02",
        event_end_date: "2026-11-03",
      }),
    ).toEqual({ start: "2026-11-02", end: "2026-11-05" });
    expect(
      holdWindow({
        load_in_date: "2026-11-01",
        load_out_date: null,
        event_start_date: "2026-11-02",
        event_end_date: "2026-11-03",
      }),
    ).toEqual({ start: "2026-11-01", end: "2026-11-03" });
  });

  it("collapses one missing side to the other", () => {
    expect(
      holdWindow({
        load_in_date: "2026-11-01",
        load_out_date: null,
      }),
    ).toEqual({ start: "2026-11-01", end: "2026-11-01" });
    expect(
      holdWindow({
        load_in_date: null,
        load_out_date: "2026-11-05",
      }),
    ).toEqual({ start: "2026-11-05", end: "2026-11-05" });
    expect(
      holdWindow({
        load_in_date: null,
        load_out_date: null,
        event_start_date: "2026-11-02",
      }),
    ).toEqual({ start: "2026-11-02", end: "2026-11-02" });
  });

  it("returns nulls with no dates and conflicts with any window", () => {
    const window = holdWindow({ load_in_date: null, load_out_date: null });
    expect(window).toEqual({ start: null, end: null });
    expect(windowsOverlap(window.start, window.end, "2026-11-01", "2026-11-09")).toBe(true);
    expect(windowsOverlap(window.start, window.end, null, null)).toBe(true);
  });
});

describe("validateProjectDates", () => {
  it("accepts a clean load window around the event", () => {
    expect(
      validateProjectDates({
        event_start_date: "2026-11-28T14:00",
        event_end_date: "2026-11-28T22:00",
        load_in_date: "2026-11-28T09:00",
        load_out_date: "2026-11-29T08:00",
      }),
    ).toEqual({});
  });

  it("rejects an event ending before it starts", () => {
    expect(
      validateProjectDates({
        event_start_date: "2026-11-28T14:00",
        event_end_date: "2026-11-27T20:00",
      }).event_end_date,
    ).toBe("Event end can't be before event start.");
  });

  it("rejects a load-in after the event starts", () => {
    expect(
      validateProjectDates({
        event_start_date: "2026-11-28T14:00",
        load_in_date: "2026-11-28T15:00",
      }).load_in_date,
    ).toBe("Load-in can't be after the event starts.");
  });

  it("rejects a load-out before the event ends", () => {
    expect(
      validateProjectDates({
        event_end_date: "2026-11-29T20:00",
        load_out_date: "2026-11-29T18:00",
      }).load_out_date,
    ).toBe("Load-out can't be before the event ends.");
  });

  it("rejects a load-out before the load-in", () => {
    expect(
      validateProjectDates({
        load_in_date: "2026-11-28T09:00",
        load_out_date: "2026-11-27T18:00",
      }).load_out_date,
    ).toBe("Load-out can't be before load-in.");
  });

  it("says nothing when dates are missing", () => {
    expect(validateProjectDates({})).toEqual({});
    expect(validateProjectDates({ event_start_date: "2026-11-28T14:00" })).toEqual({});
  });
});

describe("projectDateBounds", () => {
  it("limits each picker from the related project dates", () => {
    expect(
      projectDateBounds({
        event_start_date: "2026-11-28T14:00",
        event_end_date: "2026-11-29T22:00",
        load_in_date: "2026-11-28T09:00",
        load_out_date: "2026-11-30T08:00",
      }),
    ).toEqual({
      event_start_date: {
        minDate: "2026-11-28T09:00",
        maxDate: "2026-11-29T22:00",
      },
      event_end_date: {
        minDate: "2026-11-28T14:00",
        maxDate: "2026-11-30T08:00",
      },
      load_in_date: { maxDate: "2026-11-28T14:00" },
      load_out_date: { minDate: "2026-11-29T22:00" },
    });
  });

  it("leaves unrelated bounds open", () => {
    expect(projectDateBounds({ event_start_date: "2026-11-28T14:00" })).toEqual({
      event_start_date: { minDate: undefined, maxDate: undefined },
      event_end_date: { minDate: "2026-11-28T14:00", maxDate: undefined },
      load_in_date: { maxDate: "2026-11-28T14:00" },
      load_out_date: { minDate: undefined },
    });
  });
});
