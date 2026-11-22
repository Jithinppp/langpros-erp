import { describe, it, expect } from "vitest";
import { windowsOverlap } from "./schedule";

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

  it("never overlaps when one project has no dates at all", () => {
    expect(windowsOverlap(null, null, "2026-11-01", "2026-11-09")).toBe(false);
    expect(windowsOverlap("2026-11-01", "2026-11-09", null, null)).toBe(false);
    expect(windowsOverlap(null, null, null, null)).toBe(false);
  });
});
