import type { ProjectStatus } from "@/lib/types";

// One source for project status colour. The fallbacks are dark enough to clear
// 3:1 on #F5F5F5, because the dot is the only status cue in the list/calendar.
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted capitalize",
  confirmed: "bg-info-soft text-info capitalize",
  prep: "bg-warning-soft text-warning capitalize",
  on_site: "bg-positive-soft text-positive capitalize",
  completed: "bg-page text-muted capitalize",
  cancelled: "bg-negative-soft text-negative capitalize",
};

export const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#7e7e7e",
  confirmed: "#7b50ff",
  prep: "#b7791f",
  on_site: "#1f8f10",
  completed: "#9a9a9a",
  cancelled: "#d92d20",
};
