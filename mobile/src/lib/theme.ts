import { Platform } from "react-native";

export const colors = {
  page: "#F5F5F2",
  card: "#FFFFFF",
  ink: "#171717",
  inkBlack: "#0A0A0A",
  muted: "#686863",
  quiet: "#7D7D76",
  soft: "#F0F0EC",
  softHover: "#E5E5E0",
  line: "#E8E8E3",
  border: "#171717",
  primary: "#171717",
  primaryHover: "#2E2E2E",
  onPrimary: "#FFFFFF",
  primaryBorder: "transparent",
  lime: "#D4F65A",
  limeSoft: "#EEFFD0",
  limeBorder: "#A9D726",
  brand: "#171717",
  brandSoft: "#EEFFD0",
  info: "#5B3CE6",
  infoSoft: "#ECE7FF",
  positive: "#3C6B11",
  positiveSoft: "#E9FFC4",
  warning: "#9A5B00",
  warningSoft: "#FFE7C2",
  negative: "#B3261E",
  negativeSoft: "#FDE3E3",
  purple: "#7B4DFF",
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
  metric: 32,
};

export const surfaceRadius = 24;

export const radius = {
  card: 24,
  popover: 24,
  sheet: 24,
  control: 999,
  field: 14,
  tile: 16,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

// Web-matched soft elevation: white surfaces float on the warm canvas.
export const shadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.04,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 4 },
  elevation: 1,
};
export const floatingShadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
};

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
