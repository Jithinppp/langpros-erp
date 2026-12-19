// The project palette — Google Calendar style. Auto mode rotates through
// these by job number so a board full of shows reads at a glance.
export const PROJECT_COLORS = [
  "#7055f6", // violet
  "#61d1ab", // mint
  "#ffa900", // amber
  "#d94326", // red-orange
  "#5a8cf2", // blue
  "#bf5af2", // purple
  "#4ca1b3", // teal
  "#a4b946", // olive
  "#f25a8c", // pink
  "#2c293d", // ink
] as const;

export const AUTO_COLOR = "";

// Auto-rotate by the job's daily counter.
export const rotateColor = (n: number): string =>
  PROJECT_COLORS[(n - 1) % PROJECT_COLORS.length];

export const isProjectColor = (value: string | null): boolean =>
  !!value && /^#[0-9a-fA-F]{6}$/.test(value);
