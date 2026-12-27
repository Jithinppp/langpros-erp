import { Platform } from "react-native";

// Mirrors the web app's Gemini design tokens in app/globals.css.
export const colors = {
  page: "#FAF9F9",
  card: "#FFFFFF",
  ink: "#1F1F1F",
  inkBlack: "#0F1113",
  muted: "#444746",
  quiet: "#737373",
  icon: "#727676",
  soft: "#F2F0F0",
  softHover: "#E8E6E6",
  line: "transparent",
  border: "transparent",
  primary: "#9DD2FF",
  primaryHover: "#8AC5F5",
  onPrimary: "#0F1113",
  primaryBorder: "transparent",
  brand: "#0B57D0",
  brandDark: "#0842A0",
  brandSoft: "#E8F0FE",
  link: "#0B57D0",
  linkHover: "#0842A0",
  glow: "#C2E2FD",
  glowSoft: "rgba(194, 226, 253, 0.42)",
  info: "#2F5FE0",
  infoSoft: "#E4EAFF",
  positive: "#146C2E",
  positiveSoft: "#D7F5DA",
  warning: "#9A4300",
  warningSoft: "#FFE8D6",
  negative: "#B3261E",
  negativeDark: "#8F1B13",
  negativeSoft: "#FCE7E7",
  negativeSoftHover: "#F8D7D7",
  white: "#FFFFFF",
};

// Google Sans Flex, loaded in app/_layout.tsx to match the web app.
export const fonts = {
  light: "GoogleSansFlex_300Light",
  regular: "GoogleSansFlex_400Regular",
  medium: "GoogleSansFlex_500Medium",
};

export const monoFont = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
}) as string;

// Web chart palette from app/globals.css (--chart-1 … --chart-5 + brand blue).
export const chartColors = [
  "#7055F6",
  "#61D1AB",
  "#FFA900",
  "#D94326",
  "#5A8CF2",
  "#0B57D0",
];

export const type = {
  metric: 28,
  body: 14,
  small: 13,
  caption: 12,
};

export const surfaceRadius = 28;

export const radius = {
  card: 28,
  popover: 24,
  sheet: 28,
  control: 999,
  field: 999,
  tile: 28,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

// Web-matched elevation: white cards float on the warm off-white canvas.
export const shadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.04,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 0 },
  elevation: 1,
};

export const controlShadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.14,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

export const primaryShadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.16,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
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
    case "on_site":
      return "positive";
    case "checked_out":
    case "confirmed":
      return "info";
    case "in_repair":
    case "prep":
      return "warning";
    case "cancelled":
    case "missing":
      return "negative";
    case "draft":
    case "completed":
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
