import type { Role } from "./types";

export const TOGGLEABLE_ROLES = ["INV", "PM", "PM-INV", "TECH"] as const;
export type ToggleableRole = (typeof TOGGLEABLE_ROLES)[number];

export type FeatureKey =
  | "dashboard"
  | "calendar"
  | "availability"
  | "projects"
  | "assets"
  | "kits"
  | "units"
  | "purchases"
  | "cases"
  | "subrent"
  | "maintenance"
  | "catalog"
  | "locations"
  | "suppliers"
  | "clients"
  | "venues"
  | "utils"
  | "audit"
  | "gear_proposals";

export type FeatureDef = {
  key: FeatureKey;
  label: string;
  group: "Daily" | "Inventory" | "Projects";
  roles: ToggleableRole[];
};

export const FEATURES: FeatureDef[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    group: "Daily",
    roles: ["INV", "PM", "PM-INV", "TECH"],
  },
  {
    key: "calendar",
    label: "Calendar",
    group: "Daily",
    roles: ["INV", "PM", "PM-INV", "TECH"],
  },
  {
    key: "availability",
    label: "Availability",
    group: "Daily",
    roles: ["INV", "PM", "PM-INV", "TECH"],
  },
  {
    key: "projects",
    label: "Projects",
    group: "Daily",
    roles: ["PM", "PM-INV", "TECH"],
  },
  {
    key: "assets",
    label: "Assets",
    group: "Inventory",
    roles: ["INV", "PM", "PM-INV", "TECH"],
  },
  {
    key: "kits",
    label: "Kits",
    group: "Inventory",
    roles: ["INV", "PM-INV", "TECH"],
  },
  {
    key: "units",
    label: "Numbered units",
    group: "Inventory",
    roles: ["INV", "PM-INV", "TECH"],
  },
  {
    key: "cases",
    label: "Flight cases",
    group: "Inventory",
    roles: ["INV", "PM-INV", "TECH"],
  },
  {
    key: "purchases",
    label: "Purchases",
    group: "Inventory",
    roles: ["INV", "PM", "PM-INV"],
  },
  {
    key: "subrent",
    label: "Sub-rented",
    group: "Inventory",
    roles: ["INV", "PM", "PM-INV"],
  },
  {
    key: "maintenance",
    label: "Maintenance",
    group: "Inventory",
    roles: ["INV", "PM-INV", "TECH"],
  },
  {
    key: "catalog",
    label: "Catalog",
    group: "Inventory",
    roles: ["INV", "PM-INV"],
  },
  {
    key: "locations",
    label: "Locations",
    group: "Inventory",
    roles: ["INV", "PM-INV"],
  },
  {
    key: "suppliers",
    label: "Suppliers",
    group: "Inventory",
    roles: ["INV", "PM", "PM-INV"],
  },
  {
    key: "audit",
    label: "Audit log",
    group: "Inventory",
    roles: ["INV", "PM-INV"],
  },
  {
    key: "clients",
    label: "Clients",
    group: "Projects",
    roles: ["PM", "PM-INV"],
  },
  {
    key: "venues",
    label: "Venues",
    group: "Projects",
    roles: ["PM", "PM-INV"],
  },
  {
    key: "utils",
    label: "Utils / project types",
    group: "Projects",
    roles: ["PM", "PM-INV"],
  },
  {
    key: "gear_proposals",
    label: "Propose gear requests",
    group: "Projects",
    roles: ["TECH"],
  },
];

export const FEATURE_KEYS = FEATURES.map((feature) => feature.key);

export function featureDef(key: string): FeatureDef | undefined {
  return FEATURES.find((feature) => feature.key === key);
}

export function roleHasFeatureOptions(role: ToggleableRole, key: FeatureKey) {
  return featureDef(key)?.roles.includes(role) ?? false;
}

// Maps a web area path to the feature that controls it. An area consumed by
// more than one role uses the same key everywhere; profile pages and unknown
// paths return null so they stay available.
export function featureForPath(pathname: string): FeatureKey | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path.startsWith("/admin")) return null;
  if (path.startsWith("/projects/")) return "projects";

  let area: "inv" | "pm" | "pm-inv" | "tech";
  let rest: string;
  if (path === "/pm") return "projects";
  if (path.startsWith("/pm-inv")) {
    area = "pm-inv";
    rest = path.slice("/pm-inv".length);
  } else if (path.startsWith("/inv")) {
    area = "inv";
    rest = path.slice("/inv".length);
  } else if (path.startsWith("/pm")) {
    area = "pm";
    rest = path.slice("/pm".length);
  } else if (path.startsWith("/tech")) {
    area = "tech";
    rest = path.slice("/tech".length);
  } else {
    return null;
  }

  const segment = rest.split("/").filter(Boolean)[0] ?? "";
  if (!segment) {
    if (area === "pm-inv" || area === "inv") return "dashboard";
    return "projects";
  }
  switch (segment) {
    case "dashboard":
      return "dashboard";
    case "calendar":
      return "calendar";
    case "availability":
      return "availability";
    case "projects":
    case "new":
      return "projects";
    case "profile":
      return null;
    case "assets":
      return "assets";
    case "kits":
      return "kits";
    case "devices":
    case "units":
      return "units";
    case "purchases":
      return "purchases";
    case "cases":
      return "cases";
    case "subrent":
      return "subrent";
    case "maintenance":
      return "maintenance";
    case "catalog":
      return "catalog";
    case "locations":
      return "locations";
    case "suppliers":
      return "suppliers";
    case "clients":
      return "clients";
    case "venues":
      return "venues";
    case "utils":
      return "utils";
    case "audit":
      return "audit";
    default:
      return null;
  }
}

export function isToggleableRole(role: Role | null | undefined): role is ToggleableRole {
  return Boolean(role && (TOGGLEABLE_ROLES as readonly string[]).includes(role));
}
