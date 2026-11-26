import { describe, expect, it } from "vitest";
import { toDisplay, toIso } from "./date-input";

describe("date input format", () => {
  it("shows an ISO date as DD-MM-YYYY", () => {
    expect(toDisplay("2026-11-27", false)).toBe("27-11-2026");
    expect(toIso("27-11-2026", false)).toBe("2026-11-27");
  });

  it("keeps the time on date-time fields", () => {
    expect(toDisplay("2026-11-27T14:30", true)).toBe("27-11-2026 14:30");
    expect(toIso("27-11-2026 14:30", true)).toBe("2026-11-27T14:30");
  });

  it("rejects impossible dates instead of saving them", () => {
    expect(toIso("31-02-2026", false)).toBe("");
    expect(toIso("27/11/2026", false)).toBe("");
    expect(toIso("27-11-2026 25:00", true)).toBe("");
  });
});
