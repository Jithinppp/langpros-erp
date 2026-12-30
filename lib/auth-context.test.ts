import { describe, expect, it } from "vitest";
import { parseAuthHeaders } from "./auth-context";
import { FEATURE_KEYS } from "./features";

const get = (headers: Record<string, string>) => (name: string) =>
  headers[name] ?? null;

describe("parseAuthHeaders", () => {
  it("parses uid, role and full name from stamped headers", () => {
    const ctx = parseAuthHeaders(
      get({
        "x-uid": "00000000-0000-0000-0000-000000000001",
        "x-role": "PM",
        "x-full-name": "Jithin P",
      }),
    );
    expect(ctx).toEqual({
      uid: "00000000-0000-0000-0000-000000000001",
      role: "PM",
      fullName: "Jithin P",
      email: null,
      createdAt: null,
      disabledFeatures: [],
      fromProxy: true,
    });
  });

  it("rejects an unknown role value", () => {
    const ctx = parseAuthHeaders(get({ "x-uid": "u1", "x-role": "SUPERADMIN" }));
    expect(ctx.role).toBeNull();
    expect(ctx.uid).toBe("u1");
  });

  it("filters disabled features to known keys", () => {
    const ctx = parseAuthHeaders(
      get({
        "x-uid": "u1",
        "x-role": "TECH",
        "x-features-off": `${FEATURE_KEYS.slice(0, 2).join(",")},bogus`,
      }),
    );
    expect(ctx.disabledFeatures).toEqual(FEATURE_KEYS.slice(0, 2));
  });

  it("returns an empty context when nothing is stamped", () => {
    const ctx = parseAuthHeaders(get({}));
    expect(ctx).toEqual({
      uid: null,
      role: null,
      fullName: null,
      email: null,
      createdAt: null,
      disabledFeatures: [],
      fromProxy: false,
    });
  });
});
