import type { ProjectStatus } from "@/lib/types";

// One source for project status colour. The fallbacks are dark enough to clear
// 3:1 on #F3F3F7, because the dot is the only status cue in the list/calendar.
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted capitalize",
  confirmed: "bg-brand-soft text-brand capitalize",
  prep: "bg-purple-soft text-purple-ink capitalize",
  on_site: "bg-positive-soft text-positive capitalize",
  completed: "bg-page text-muted capitalize",
  cancelled: "bg-negative-soft text-negative capitalize",
};

export const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#5c5970",
  confirmed: "#684cec",
  prep: "#6b21a8",
  on_site: "#0b4b38",
  completed: "#706d85",
  cancelled: "#b92d17",
};
