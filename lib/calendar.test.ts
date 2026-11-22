import { describe, it, expect } from "vitest";
import { monthGrid, coversDay } from "./calendar";

const nov = (day: number) => new Date(2026, 10, day);

describe("monthGrid", () => {
  it("pads the first week with nulls up to Monday", () => {
    const grid = monthGrid(2026, 10); // November 2026 starts on a Sunday
    expect(grid[0]).toEqual([null, null, null, null, null, null, nov(1)]);
  });

  it("ends each week on Sunday and pads the last week", () => {
    const grid = monthGrid(2026, 10); // November 2026 ends on Monday the 30th
    expect(grid[grid.length - 1]).toEqual([nov(30), null, null, null, null, null, null]);
  });

  it("returns full weeks for a month that starts on a Monday", () => {
    const grid = monthGrid(2027, 1); // February 2027 starts on a Monday
    expect(grid[0]).toEqual([
      new Date(2027, 1, 1),
      new Date(2027, 1, 2),
      new Date(2027, 1, 3),
      new Date(2027, 1, 4),
      new Date(2027, 1, 5),
      new Date(2027, 1, 6),
      new Date(2027, 1, 7),
    ]);
    expect(grid.length).toBe(4);
  });
});

describe("coversDay", () => {
  it("covers days inside the window inclusively", () => {
    expect(coversDay("2026-11-01", "2026-11-05", nov(1))).toBe(true);
    expect(coversDay("2026-11-01", "2026-11-05", nov(5))).toBe(true);
    expect(coversDay("2026-11-01", "2026-11-05", nov(3))).toBe(true);
  });

  it("does not cover days outside the window", () => {
    expect(coversDay("2026-11-01", "2026-11-05", nov(6))).toBe(false);
  });

  it("collapses a missing date to the one that is set", () => {
    expect(coversDay("2026-11-05", null, nov(5))).toBe(true);
    expect(coversDay("2026-11-05", null, nov(6))).toBe(false);
    expect(coversDay(null, "2026-11-05", nov(5))).toBe(true);
  });

  it("covers nothing when both dates are missing", () => {
    expect(coversDay(null, null, nov(5))).toBe(false);
  });
});
