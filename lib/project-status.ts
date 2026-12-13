import type { ProjectStatus } from "@/lib/types";

// One source for project status colour. The fallbacks are dark enough to clear
// 3:1 on #F5F5F7, because the dot is the only status cue in the list/calendar.
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted",
  confirmed: "bg-brand-soft text-brand",
  prep: "bg-warning-soft text-warning",
  on_site: "bg-positive-soft text-positive",
  completed: "bg-page text-muted",
  cancelled: "bg-negative-soft text-negative",
};

export const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#6b7280",
  confirmed: "#5b6ee1",
  prep: "#b45309",
  on_site: "#047857",
  completed: "#4b5563",
  cancelled: "#dc2626",
};
