import { describe, it, expect } from "vitest";
import { windowsOverlap, validateProjectDates } from "./schedule";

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
