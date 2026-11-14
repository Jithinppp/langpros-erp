import { describe, it, expect } from "vitest";
import { nextDueDate, formatDate } from "./maintenance";

function expectDate(
  actual: Date,
  y: number,
  m: number,
  d: number,
) {
  expect(actual.getFullYear()).toBe(y);
  expect(actual.getMonth()).toBe(m); // 0-indexed
  expect(actual.getDate()).toBe(d);
}

describe("nextDueDate", () => {
  it("advances monthly across a month-end (Jan 31 -> Feb 28, non-leap)", () => {
    expectDate(nextDueDate(new Date(2026, 0, 31), "monthly", 1), 2026, 1, 28);
  });

  it("advances monthly across a month-end into a leap year (Jan 31 -> Feb 29)", () => {
    expectDate(nextDueDate(new Date(2024, 0, 31), "monthly", 1), 2024, 1, 29);
  });

  it("advances weekly by 7 days", () => {
    expectDate(nextDueDate(new Date(2026, 0, 1), "weekly", 1), 2026, 0, 8);
  });

  it("advances quarterly (Jan 31 -> Apr 30)", () => {
    expectDate(nextDueDate(new Date(2026, 0, 31), "quarterly", 1), 2026, 3, 30);
  });

  it("advances yearly across a leap day (Feb 29 2024 -> Feb 28 2025)", () => {
    expectDate(nextDueDate(new Date(2024, 1, 29), "yearly", 1), 2025, 1, 28);
  });

  it("respects an interval multiplier (every 2 months)", () => {
    expectDate(nextDueDate(new Date(2026, 0, 15), "monthly", 2), 2026, 2, 15);
  });
});

describe("formatDate", () => {
  it("formats from local date components (never shifts by UTC)", () => {
    expect(formatDate(new Date(2026, 0, 31))).toBe("2026-01-31");
  });

  it("zero-pads month and day", () => {
    expect(formatDate(new Date(2026, 2, 5))).toBe("2026-03-05");
  });
});
