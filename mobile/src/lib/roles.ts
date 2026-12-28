export type Role = "INV" | "PM" | "PM-INV" | "TECH" | "ADMIN";

export const ROLE_LABELS: Record<Role, string> = {
  INV: "Inventory manager",
  PM: "Project manager",
  "PM-INV": "Project & Inventory",
  TECH: "Technician",
  ADMIN: "Administrator",
};

export function isInvLike(role: string | null | undefined): boolean {
  return role === "INV" || role === "PM-INV" || role === "ADMIN";
}

export function isPmLike(role: string | null | undefined): boolean {
  return role === "PM" || role === "PM-INV" || role === "ADMIN";
}

export function isTech(role: string | null | undefined): boolean {
  return role === "TECH";
}

export function isAdmin(role: string | null | undefined): boolean {
  return role === "ADMIN";
}

export function roleLabel(role: string | null | undefined): string {
  if (role && role in ROLE_LABELS) {
    return ROLE_LABELS[role as Role];
  }
  return role ?? "No role";
}

export function roleSummary(role: string | null | undefined): string {
  switch (role) {
    case "TECH":
      return "Scan gear on assigned projects and look up gear codes.";
    case "INV":
      return "Inventory overview, project scanning and gear lookups.";
    case "PM":
      return "Browse projects and gear, and look up gear codes.";
    case "PM-INV":
      return "Projects plus inventory, with project scanning and lookups.";
    case "ADMIN":
      return "Planned: all areas plus user and access management.";
    default:
      return "View projects and scan gear.";
  }
}

export type RoleCapabilities = {
  scanProject: boolean;
  lookup: boolean;
  projectPlanning: boolean;
  inventoryManage: boolean;
  users: boolean;
};

export function capabilities(role: string | null | undefined): RoleCapabilities {
  return {
    scanProject: isTech(role) || isInvLike(role),
    lookup: true,
    projectPlanning: isPmLike(role),
    inventoryManage: isInvLike(role),
    users: isAdmin(role),
  };
}
