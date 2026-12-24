import { describe, expect, it } from "vitest";
import { formatDateInput, parseDateInput } from "./date-input";

describe("parseDateInput", () => {
  it("keeps a date-only value on the same local day", () => {
    const date = parseDateInput("2026-12-25", "date");
    expect(date?.getFullYear()).toBe(2026);
    expect(date?.getMonth()).toBe(11);
    expect(date?.getDate()).toBe(25);
  });

  it("reads the wall-clock time of a datetime-local value", () => {
    expect(formatDateInput(parseDateInput("2026-12-25T14:30", "datetime-local")!, "datetime-local")).toBe(
      "2026-12-25T14:30",
    );
  });

  it("rejects impossible dates and bad input", () => {
    expect(parseDateInput("2026-02-31", "date")).toBeNull();
    expect(parseDateInput("not-a-date", "date")).toBeNull();
    expect(parseDateInput("2026-12-25T25:00", "datetime-local")).toBeNull();
  });

  it("ignores the time for a date input", () => {
    expect(formatDateInput(parseDateInput("2026-12-25T14:30", "date")!, "date")).toBe(
      "2026-12-25",
    );
  });
});
