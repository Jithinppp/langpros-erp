// The project palette — Google Calendar style. Auto mode rotates through
// these by job number so a board full of shows reads at a glance.
export const PROJECT_COLORS = [
  "#7986cb", // blue
  "#33b679", // green
  "#f6bf26", // yellow
  "#e67c73", // salmon
  "#8e24aa", // purple
  "#039be5", // cyan
  "#f4511e", // orange
  "#3f51b5", // indigo
  "#9e69af", // lavender
  "#795548", // brown
  "#5f6368", // gray
  "#c2185b", // magenta
] as const;

export const AUTO_COLOR = "";

// Auto-rotate by the job's daily counter.
export const rotateColor = (n: number): string =>
  PROJECT_COLORS[(n - 1) % PROJECT_COLORS.length];

export const isProjectColor = (value: string | null): boolean =>
  !!value && /^#[0-9a-fA-F]{6}$/.test(value);
