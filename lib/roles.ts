import type { Role } from "./types";

// The earlier draft of this role used PM_INV (underscore). Both are accepted;
// the migration normalises stored profiles to PM-INV.
export const ROLE_LABELS: Record<Role, string> = {
  INV: "Inventory manager",
  PM: "Project manager",
  "PM-INV": "Project & Inventory",
  TECH: "Technician",
};

export function isPmInv(role: Role | null | undefined): boolean {
  return role === "PM-INV";
}

export function isInvLike(role: Role | null | undefined): boolean {
  return role === "INV" || isPmInv(role);
}

export function isPmLike(role: Role | null | undefined): boolean {
  return role === "PM" || isPmInv(role);
}

/** The first page a signed-in role lands on. */
export function homeFor(role: Role | null | undefined): string {
  if (isPmInv(role)) return "/pm-inv/dashboard";
  if (role === "INV") return "/inv/dashboard";
  if (role === "PM") return "/pm/dashboard";
  if (role === "TECH") return "/tech/dashboard";
  return "/login";
}
