import type { Role } from "./types";

// One place for what a role can do, so a new role never needs a hunt through
// layouts/actions. PM_INV is the union of INV and PM.

export const ROLE_LABELS: Record<Role, string> = {
  INV: "Inventory manager",
  PM: "Project manager",
  PM_INV: "Projects & inventory",
  TECH: "Technician",
};

export function canManageInventory(role: Role | null | undefined): boolean {
  return role === "INV" || role === "PM_INV";
}

export function canManageProjects(role: Role | null | undefined): boolean {
  return role === "PM" || role === "PM_INV";
}

/** The first page a signed-in role lands on. */
export function homeFor(role: Role | null | undefined): string {
  if (role === "TECH") return "/tech";
  if (role === "PM_INV") return "/pm-inv/dashboard";
  if (role === "PM") return "/pm";
  if (role === "INV") return "/inv/dashboard";
  return "/login";
}
