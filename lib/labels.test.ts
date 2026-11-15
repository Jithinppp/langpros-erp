import { describe, it, expect } from "vitest";
import { encodeCode128, encodeQrMatrix } from "./labels";

describe("encodeCode128", () => {
  it("encodes AUD-00012 with Start B, payload, checksum, and 13-module Stop", () => {
    const bits = encodeCode128("AUD-00012");
    // Start B (11) + 9 chars * 11 (99) + checksum (11) + Stop (13) = 134 modules
    expect(bits).toHaveLength(134);
    expect(bits.startsWith("11010010000")).toBe(true); // Start B (104)
    expect(bits.endsWith("1100011101011")).toBe(true); // Stop
  });

  it("throws on empty or non-ASCII input", () => {
    expect(() => encodeCode128("   ")).toThrow();
    expect(() => encodeCode128("AUD-00012\n")).toThrow();
  });
});

describe("encodeQrMatrix", () => {
  it("builds a 21x21 Version 1 matrix for standard asset tags", () => {
    const m = encodeQrMatrix("AUD-00012");
    expect(m).toHaveLength(21);
    expect(m[0]).toHaveLength(21);
    // Top-left 7x7 finder pattern corners and center are dark
    expect(m[0][0]).toBe(true);
    expect(m[0][6]).toBe(true);
    expect(m[6][0]).toBe(true);
    expect(m[6][6]).toBe(true);
    expect(m[3][3]).toBe(true);
    // White separator around finder pattern
    expect(m[7][0]).toBe(false);
    expect(m[0][7]).toBe(false);
  });

  it("steps up to a 25x25 Version 2 matrix for tags between 15 and 26 bytes", () => {
    const m = encodeQrMatrix("WIRELESS-MIC-00012");
    expect(m).toHaveLength(25);
    expect(m[0]).toHaveLength(25);
    // Alignment pattern center at (18, 18) is dark
    expect(m[18][18]).toBe(true);
  });

  it("throws on empty or overly long input", () => {
    expect(() => encodeQrMatrix("")).toThrow();
    expect(() => encodeQrMatrix("A".repeat(30))).toThrow();
  });
});
