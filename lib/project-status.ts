import type { ProjectStatus } from "@/lib/types";

// One source for project status colour. The fallbacks are dark enough to clear
// 3:1 on white, because the dot is the only status cue in the list/calendar.
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted",
  confirmed: "bg-brand-soft text-brand",
  prep: "bg-amber-50 text-amber-700",
  on_site: "bg-emerald-50 text-emerald-700",
  completed: "bg-page text-muted",
  cancelled: "bg-red-50 text-red-700",
};

export const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#6b7280",
  confirmed: "#005cff",
  prep: "#b45309",
  on_site: "#15803d",
  completed: "#4b5563",
  cancelled: "#d92d20",
};
