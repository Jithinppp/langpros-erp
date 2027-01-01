import type { Role } from "./types";

// The earlier draft of this role used PM_INV (underscore). Both are accepted;
// the migration normalises stored profiles to PM-INV.
export const ROLE_LABELS: Record<Role, string> = {
  INV: "Inventory manager",
  PM: "Project manager",
  "PM-INV": "Project & Inventory",
  TECH: "Technician",
  ADMIN: "Administrator",
};

// Lowest to highest privilege; the invite form defaults to TECH.
export const ROLES = [
  "TECH",
  "INV",
  "PM",
  "PM-INV",
  "ADMIN",
] as const satisfies readonly Role[];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function isAdmin(role: Role | null | undefined): boolean {
  return role === "ADMIN";
}

export function isPmInv(role: Role | null | undefined): boolean {
  return role === "PM-INV";
}

export function isTech(role: Role | null | undefined): boolean {
  return role === "TECH";
}

export function isInvLike(role: Role | null | undefined): boolean {
  return role === "INV" || isPmInv(role) || isAdmin(role);
}

export function isPmLike(role: Role | null | undefined): boolean {
  return role === "PM" || isPmInv(role) || isAdmin(role);
}

/** The first page a signed-in role lands on. */
export function homeFor(role: Role | null | undefined): string {
  if (isAdmin(role)) return "/admin/features";
  if (isPmInv(role)) return "/pm-inv/dashboard";
  if (role === "INV") return "/inv/dashboard";
  if (role === "PM") return "/pm/dashboard";
  if (role === "TECH") return "/tech/dashboard";
  return "/login";
}
