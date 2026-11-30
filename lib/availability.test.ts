import { describe, it, expect } from "vitest";
import { freeStock } from "./availability";

describe("freeStock", () => {
  it("removes broken, lost and retired units from stock", () => {
    expect(freeStock(10, 3, 2, 0, false)).toBe(5);
  });

  it("counts a claim once, not again as out-now", () => {
    // 4 claimed, 2 of them physically out: still only 4 committed.
    expect(freeStock(10, 0, 4, 2, true)).toBe(6);
  });

  it("subtracts units that are out now when the period includes today", () => {
    // Overdue checkout on a project whose window no longer overlaps: no claim.
    expect(freeStock(10, 0, 0, 3, true)).toBe(7);
  });

  it("ignores out-now units for a period that does not include today", () => {
    expect(freeStock(10, 0, 0, 3, false)).toBe(10);
  });

  it("goes negative when the plan is short", () => {
    expect(freeStock(2, 0, 5, 0, false)).toBe(-3);
  });
});
