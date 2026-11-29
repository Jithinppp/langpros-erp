import { describe, it, expect } from "vitest";
import { ASSET_STATUSES } from "./types";

describe("AssetStatus types", () => {
  it("includes missing in ASSET_STATUSES", () => {
    expect(ASSET_STATUSES).toContain("missing");
  });
});
