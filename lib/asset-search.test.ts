import { describe, it, expect } from "vitest";
import { matchesExact } from "./asset-search";

describe("matchesExact", () => {
  it("matches the query only as a whole token", () => {
    expect(matchesExact("Bosch CCU", "CCU")).toBe(true);
    expect(matchesExact("Bosch CCU2", "CCU")).toBe(false);
    expect(matchesExact("CCU-2", "CCU")).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(matchesExact("Bosch ccu", "CCU")).toBe(true);
    expect(matchesExact("Bosch CCU", "ccu")).toBe(true);
  });

  it("handles multi-word phrases and punctuation in the query", () => {
    expect(matchesExact("Shure Wireless Mic 2", "wireless mic")).toBe(true);
    expect(matchesExact("Shure Wireless Microphone", "wireless mic")).toBe(false);
    expect(matchesExact("BOSCH CCU-2", "CCU-2")).toBe(true);
    expect(matchesExact("BOSCH CCU-23", "CCU-2")).toBe(false);
  });

  it("returns false for an empty query", () => {
    expect(matchesExact("anything", "   ")).toBe(false);
  });
});
