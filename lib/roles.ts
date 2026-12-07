import type { Role } from "./types";

// One place for what a role can do, so a new role never needs a hunt through
// layouts/actions. PRO_INV is the union of INV and PM.

export const ROLE_LABELS: Record<Role, string> = {
  INV: "Inventory manager",
  PM: "Project manager",
  PRO_INV: "Projects & inventory",
  TECH: "Technician",
};

export function canManageInventory(role: Role | null | undefined): boolean {
  return role === "INV" || role === "PRO_INV";
}

export function canManageProjects(role: Role | null | undefined): boolean {
  return role === "PM" || role === "PRO_INV";
}

/** The first page a signed-in role lands on. */
export function homeFor(role: Role | null | undefined): string {
  if (role === "TECH") return "/tech";
  if (role === "PM" || role === "PRO_INV") return "/pm";
  if (role === "INV") return "/inv/dashboard";
  return "/login";
}
