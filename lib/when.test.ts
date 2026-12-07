import { describe, expect, it } from "vitest";
import {
  companyDay,
  companyDayPlus,
  companyNow,
  formatDate,
  formatWhen,
} from "./when";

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

describe("companyNow", () => {
  it("reads the clock in Dubai, not UTC", () => {
    expect(companyNow(new Date("2026-11-24T21:05:00Z"))).toBe(
      "2026-11-25T01:05",
    );
  });

  it("uses 00 for midnight, not 24", () => {
    expect(companyNow(new Date("2026-11-24T20:00:00Z"))).toBe(
      "2026-11-25T00:00",
    );
  });
});

describe("formatWhen", () => {
  it("shows a naive project datetime as dd/MM/yyyy HH:mm", () => {
    expect(formatWhen("2026-11-28T14:00:00")).toBe("28/11/2026 14:00");
  });

  it("shows a date-only value with no time", () => {
    expect(formatWhen("2026-11-28")).toBe("28/11/2026");
  });

  it("converts a real instant to the company zone", () => {
    // 13:00 UTC is 17:00 in Dubai (UTC+4).
    expect(formatWhen("2026-12-07T13:00:00+00:00")).toBe("07/12/2026 17:00");
  });

  it("returns null for empty or unparseable values", () => {
    expect(formatWhen(null)).toBe(null);
    expect(formatWhen("not-a-date")).toBe(null);
  });
});

describe("formatDate", () => {
  it("drops the time from an instant", () => {
    expect(formatDate("2026-12-07T13:00:00+00:00")).toBe("07/12/2026");
  });

  it("keeps a date-only value", () => {
    expect(formatDate("2026-11-28")).toBe("28/11/2026");
  });
});
