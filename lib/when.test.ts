import { describe, expect, it } from "vitest";
import { companyDay, companyDayPlus } from "./when";

describe("companyDay", () => {
  it("reads the day in Dubai, not the server zone", () => {
    // 21:00 UTC is already 01:00 the next day in Dubai (UTC+4).
    expect(companyDay(new Date("2026-11-24T21:00:00Z"))).toBe("2026-11-25");
    // 19:00 UTC is still 23:00 the same day in Dubai.
    expect(companyDay(new Date("2026-11-24T19:00:00Z"))).toBe("2026-11-24");
  });

  it("spans a year boundary correctly", () => {
    expect(companyDay(new Date("2026-12-31T20:30:00Z"))).toBe("2027-01-01");
  });

  it("companyDayPlus(0) is today in Dubai", () => {
    expect(companyDayPlus(0)).toBe(companyDay());
  });
});
