import type { ProjectStatus } from "@/lib/types";

// One source for project status colour. The fallbacks are dark enough to clear
// 3:1 on #F3F3F7, because the dot is the only status cue in the list/calendar.
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted capitalize",
  confirmed: "bg-info-soft text-info capitalize",
  prep: "bg-warning-soft text-warning capitalize",
  on_site: "bg-positive-soft text-positive capitalize",
  completed: "bg-page text-muted capitalize",
  cancelled: "bg-negative-soft text-negative capitalize",
};

export const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#5c5970",
  confirmed: "#2f5fe0",
  prep: "#9a4300",
  on_site: "#146c2e",
  completed: "#706d85",
  cancelled: "#b3261e",
};
