import { describe, it, expect } from "vitest";
import { formatJobNumber } from "./jobs";

describe("formatJobNumber", () => {
  it("formats a day and counter as JOB-YYYYMMDD-NNN", () => {
    expect(formatJobNumber("2026-11-22", 3)).toBe("JOB-20261122-003");
  });

  it("pads the counter to three digits", () => {
    expect(formatJobNumber("2026-01-05", 1)).toBe("JOB-20260105-001");
    expect(formatJobNumber("2026-01-05", 42)).toBe("JOB-20260105-042");
  });

  it("keeps counters past 999 unpadded", () => {
    expect(formatJobNumber("2026-01-05", 1234)).toBe("JOB-20260105-1234");
  });
});
