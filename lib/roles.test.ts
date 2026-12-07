import { describe, expect, it } from "vitest";
import {
  ROLE_LABELS,
  canManageInventory,
  canManageProjects,
  homeFor,
} from "./roles";
import type { Role } from "./types";

const ROLES: Role[] = ["INV", "PM", "PM_INV", "TECH"];

describe("role capabilities", () => {
  it("PM_INV has both inventory and project management", () => {
    expect(canManageInventory("PM_INV")).toBe(true);
    expect(canManageProjects("PM_INV")).toBe(true);
  });

  it("keeps single-area roles single", () => {
    expect(canManageInventory("INV")).toBe(true);
    expect(canManageProjects("INV")).toBe(false);
    expect(canManageProjects("PM")).toBe(true);
    expect(canManageInventory("PM")).toBe(false);
    expect(canManageInventory("TECH")).toBe(false);
    expect(canManageProjects("TECH")).toBe(false);
  });

  it("treats a missing role as no access", () => {
    expect(canManageInventory(null)).toBe(false);
    expect(canManageProjects(undefined)).toBe(false);
  });

  it("lands each role on its own home", () => {
    expect(homeFor("INV")).toBe("/inv/dashboard");
    expect(homeFor("PM")).toBe("/pm");
    expect(homeFor("PM_INV")).toBe("/pm-inv/dashboard");
    expect(homeFor("TECH")).toBe("/tech");
    expect(homeFor(null)).toBe("/login");
  });

  it("labels every role", () => {
    for (const role of ROLES) expect(ROLE_LABELS[role]).toBeTruthy();
  });
});
