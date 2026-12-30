import { describe, expect, it } from "vitest";
import {
  FEATURES,
  featureForPath,
  roleHasFeatureOptions,
  TOGGLEABLE_ROLES,
} from "./features";

describe("featureForPath", () => {
  it("maps area routes to their module feature", () => {
    expect(featureForPath("/inv/assets/abc")).toBe("assets");
    expect(featureForPath("/inv/kits/archived")).toBe("kits");
    expect(featureForPath("/pm")).toBe("projects");
    expect(featureForPath("/pm/projects/new")).toBe("projects");
    expect(featureForPath("/pm-inv/devices")).toBe("units");
    expect(featureForPath("/tech/projects/1")).toBe("projects");
    expect(featureForPath("/tech/units")).toBe("units");
    expect(featureForPath("/pm-inv/audit")).toBe("audit");
  });

  it("leaves profile, shared project and admin routes to their own gates", () => {
    expect(featureForPath("/inv/profile")).toBeNull();
    expect(featureForPath("/projects/1")).toBe("projects");
    expect(featureForPath("/admin/features")).toBeNull();
    expect(featureForPath("/login")).toBeNull();
  });
});

describe("role feature options", () => {
  it("only offers features a role already has an area for", () => {
    expect(roleHasFeatureOptions("INV", "catalog")).toBe(true);
    expect(roleHasFeatureOptions("TECH", "catalog")).toBe(false);
    expect(roleHasFeatureOptions("PM", "clients")).toBe(true);
    expect(roleHasFeatureOptions("INV", "clients")).toBe(false);
    expect(TOGGLEABLE_ROLES).toEqual(["INV", "PM", "PM-INV", "TECH"]);
    expect(FEATURES.every((feature) => feature.roles.length > 0)).toBe(true);
  });
});
