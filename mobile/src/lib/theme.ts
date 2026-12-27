import { Platform } from "react-native";

export const colors = {
  page: "#FAFAF8",
  card: "#FFFFFF",
  ink: "#151515",
  inkBlack: "#0A0A0A",
  muted: "#4A4A48",
  quiet: "#6B6B68",
  soft: "#F2F2EF",
  softHover: "#E8E8E4",
  line: "#E5E5E0",
  primaryBorder: "#74B7E8",
  primary: "#9DD2FF",
  primaryHover: "#8AC5F5",
  onPrimary: "#0F1113",
  brand: "#0B57D0",
  brandSoft: "#E8F0FE",
  info: "#2F5FE0",
  infoSoft: "#E4EAFF",
  positive: "#146C2E",
  positiveSoft: "#D7F5DA",
  warning: "#9A4300",
  warningSoft: "#FFE8D6",
  negative: "#B3261E",
  negativeSoft: "#FCE7E7",
  white: "#FFFFFF",
};

export const monoFont = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
}) as string;

export const type = {
  caption: 12,
  body: 14,
  title: 20,
  metric: 36,
};

export const surfaceRadius = 20;

export const radius = {
  card: 0,
  popover: 0,
  sheet: 0,
  control: 999,
  field: 999,
  tile: 0,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

// Flat mobile surfaces: no elevation or drop shadows anywhere.
export const shadow = {};
export const floatingShadow = {};

export const toneColors = {
  positive: { bg: colors.positiveSoft, fg: colors.positive },
  info: { bg: colors.infoSoft, fg: colors.info },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  negative: { bg: colors.negativeSoft, fg: colors.negative },
  muted: { bg: colors.soft, fg: colors.muted },
  brand: { bg: colors.brandSoft, fg: colors.brand },
} as const;

export type Tone = keyof typeof toneColors;

export function statusTone(status: string | null | undefined): Tone {
  switch (status) {
    case "available":
    case "confirmed":
    case "on_site":
    case "completed":
      return "positive";
    case "checked_out":
    case "prep":
    case "draft":
      return "info";
    case "in_repair":
    case "missing":
    case "cancelled":
      return "negative";
    case "retired":
      return "muted";
    default:
      return "muted";
  }
}

export function humanStatus(status: string | null | undefined): string {
  if (!status) return "—";
  const text = status.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
