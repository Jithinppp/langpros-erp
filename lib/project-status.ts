import type { ProjectStatus } from "@/lib/types";

// One source for project status colour. The fallbacks are dark enough to clear
// 3:1 on #F5F5F7, because the dot is the only status cue in the list/calendar.
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted capitalize",
  confirmed: "bg-brand-soft text-brand capitalize",
  prep: "bg-warning-soft text-warning capitalize",
  on_site: "bg-positive-soft text-positive capitalize",
  completed: "bg-page text-muted capitalize",
  cancelled: "bg-negative-soft text-negative capitalize",
};

export const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#64748b",
  confirmed: "#0066cc",
  prep: "#b45309",
  on_site: "#166534",
  completed: "#475569",
  cancelled: "#b91c1c",
};
