// The project palette — app black/gray/green/purple scheme. Auto mode rotates through
// these by job number so a board full of shows reads at a glance.
export const PROJECT_COLORS = [
  "#7b50ff", // purple
  "#2abd13", // green
  "#000000", // black
  "#7e7e7e", // gray
  "#b79bff", // soft purple
  "#6a42e6", // deep purple
  "#1f8f10", // dark green
  "#8ce07f", // soft green
  "#5e5e5e", // charcoal
  "#3d2b8f", // indigo
] as const;

export const AUTO_COLOR = "";

// Auto-rotate by the job's daily counter.
export const rotateColor = (n: number): string =>
  PROJECT_COLORS[(n - 1) % PROJECT_COLORS.length];

export const isProjectColor = (value: string | null): boolean =>
  !!value && /^#[0-9a-fA-F]{6}$/.test(value);
