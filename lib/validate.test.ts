import { describe, it, expect } from "vitest";
import {
  ValidationError,
  date,
  dateTime,
  email,
  exactLike,
  number,
  oneOf,
  requiredText,
  text,
} from "./validate";

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe("text and requiredText", () => {
  it("trims whitespace and returns null on blank", () => {
    expect(text(form({ name: "   " }), "name")).toBe(null);
    expect(text(form({ name: "  FX6  " }), "name")).toBe("FX6");
  });

  it("caps length at max", () => {
    expect(text(form({ name: "abcdef" }), "name", 3)).toBe("abc");
  });

  it("throws ValidationError when a required field is blank", () => {
    expect(() => requiredText(form({ name: " " }), "name", "Model name")).toThrow(
      ValidationError,
    );
  });
});

describe("number", () => {
  it("parses valid numbers and returns null when empty and optional", () => {
    expect(number(form({}), "qty", "Quantity")).toBe(null);
    expect(number(form({ qty: "12.5" }), "qty", "Quantity")).toBe(12.5);
  });

  it("rejects fractions when the column is an integer", () => {
    expect(() =>
      number(form({ qty: "2.5" }), "qty", "Quantity", { integer: true }),
    ).toThrow("Quantity must be a whole number.");
    expect(number(form({ qty: "3" }), "qty", "Quantity", { integer: true })).toBe(
      3,
    );
  });

  it("rejects non-numbers and out-of-range values", () => {
    expect(() => number(form({ qty: "abc" }), "qty", "Quantity")).toThrow(
      "Quantity must be a number.",
    );
    expect(() =>
      number(form({ qty: "-1" }), "qty", "Quantity", { min: 0 }),
    ).toThrow("Quantity must be 0 or more.");
    expect(() =>
      number(form({ qty: "11" }), "qty", "Quantity", { max: 10 }),
    ).toThrow("Quantity must be 10 or less.");
  });
});

describe("date", () => {
  it("accepts YYYY-MM-DD and rejects bad formats", () => {
    expect(date(form({ d: "2026-11-15" }), "d", "Purchase date")).toBe(
      "2026-11-15",
    );
    expect(() =>
      date(form({ d: "15/11/2026" }), "d", "Purchase date"),
    ).toThrow("Purchase date must be a valid date.");
  });

  it("rejects days the calendar does not have", () => {
    expect(() =>
      date(form({ d: "2026-02-31" }), "d", "Purchase date"),
    ).toThrow("Purchase date must be a valid date.");
  });
});

describe("dateTime", () => {
  it("accepts datetime-local values and rejects garbage", () => {
    expect(
      dateTime(form({ d: "2026-11-28T14:00" }), "d", "Load-in"),
    ).toBe("2026-11-28T14:00");
    expect(
      dateTime(form({ d: "2026-11-28T14:00:30" }), "d", "Load-in"),
    ).toBe("2026-11-28T14:00:30");
    expect(() => dateTime(form({ d: "2026-11-28" }), "d", "Load-in")).toThrow(
      "Load-in must be a valid date and time.",
    );
    expect(() =>
      dateTime(form({ d: "2026-02-31T09:00" }), "d", "Load-in"),
    ).toThrow("Load-in must be a valid date and time.");
    expect(() =>
      dateTime(form({ d: "2026-11-28T25:00" }), "d", "Load-in"),
    ).toThrow("Load-in must be a valid date and time.");
    expect(dateTime(form({}), "d", "Load-in")).toBe(null);
  });
});

describe("oneOf and email", () => {
  const allowed = ["available", "retired"] as const;

  it("returns fallback when empty and rejects unknown choices", () => {
    expect(oneOf(form({}), "status", "Status", allowed, "available")).toBe(
      "available",
    );
    expect(() =>
      oneOf(form({ status: "broken" }), "status", "Status", allowed),
    ).toThrow("Status is not a valid choice.");
  });

  it("lowercases valid email and rejects malformed addresses", () => {
    expect(email(form({ email: "  User@Example.COM " }), "email")).toBe(
      "user@example.com",
    );
    expect(() => email(form({ email: "not-an-email" }), "email")).toThrow(
      "Enter a valid email address.",
    );
  });
});

describe("exactLike", () => {
  it("escapes wildcards so a tag only matches itself", () => {
    expect(exactLike("REC-0001")).toBe("REC-0001");
    expect(exactLike("A_1%")).toBe("A\\_1\\%");
    expect(exactLike("C:\\x")).toBe("C:\\\\x");
  });
});
