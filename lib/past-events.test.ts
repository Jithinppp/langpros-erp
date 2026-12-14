import { describe, expect, it } from "vitest";
import { eventEndDay, isPastEvent } from "./past-events";

describe("isPastEvent", () => {
  const today = "2026-12-14";

  it("is true when load-out is before today", () => {
    expect(
      isPastEvent(
        { load_in_date: "2026-12-10", load_out_date: "2026-12-12" },
        today,
      ),
    ).toBe(true);
  });

  it("is false on the load-out day and after", () => {
    expect(
      isPastEvent(
        { load_in_date: "2026-12-10", load_out_date: today },
        today,
      ),
    ).toBe(false);
    expect(
      isPastEvent(
        { load_in_date: "2026-12-20", load_out_date: "2026-12-22" },
        today,
      ),
    ).toBe(false);
  });

  it("falls back to load-in when load-out is missing", () => {
    expect(eventEndDay({ load_in_date: "2026-12-01", load_out_date: null })).toBe(
      "2026-12-01",
    );
    expect(
      isPastEvent({ load_in_date: "2026-12-01", load_out_date: null }, today),
    ).toBe(true);
  });

  it("is false when both dates are missing", () => {
    expect(isPastEvent({ load_in_date: null, load_out_date: null }, today)).toBe(
      false,
    );
  });
});
