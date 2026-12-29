// Feature keys shared with the web admin role_features table. Mobile only
// checks the keys that control a mobile screen/section.
export const FEATURE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  calendar: "Calendar",
  availability: "Availability",
  projects: "Projects",
  assets: "Assets",
  kits: "Kits",
  units: "Numbered units",
  cases: "Flight cases",
  purchases: "Purchases",
  subrent: "Sub-rented",
  maintenance: "Maintenance",
  catalog: "Catalog",
  locations: "Locations",
  suppliers: "Suppliers",
  clients: "Clients",
  venues: "Venues",
  utils: "Utils",
  audit: "Audit log",
};

export function featureLabel(key: string): string {
  return FEATURE_LABELS[key] ?? "This feature";
}
