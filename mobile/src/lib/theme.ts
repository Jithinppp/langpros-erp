import { Platform } from "react-native";

// Brand palette: black, gray, light, white, green and purple.
export const colors = {
  black: "#000000",
  gray: "#7E7E7E",
  light: "#F5F5F5",
  green: "#2ABD13",
  purple: "#7B50FF",
  page: "#F5F5F5",
  card: "#FFFFFF",
  ink: "#000000",
  inkBlack: "#000000",
  muted: "#7E7E7E",
  quiet: "#9A9A9A",
  icon: "#7E7E7E",
  soft: "#F5F5F5",
  softHover: "#EBEBEB",
  panel: "#EDEDED",
  line: "#E5E5E5",
  border: "#E5E5E5",
  primary: "#7B50FF",
  primaryHover: "#6A42E6",
  onPrimary: "#FFFFFF",
  primaryBorder: "transparent",
  brand: "#7B50FF",
  brandDark: "#6A42E6",
  brandSoft: "#EFEAFF",
  link: "#7B50FF",
  linkHover: "#6A42E6",
  glow: "#7B50FF",
  glowSoft: "rgba(123, 80, 255, 0.18)",
  info: "#7B50FF",
  infoSoft: "#EFEAFF",
  positive: "#1F8F10",
  positiveSoft: "#E9F8E6",
  warning: "#B7791F",
  warningSoft: "#FEF3C7",
  negative: "#D92D20",
  negativeDark: "#B42318",
  negativeSoft: "#FDECEC",
  negativeSoftHover: "#FAD7D7",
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

// Palette-led chart colors: purple, green, black, gray and soft tints.
export const chartColors = [
  "#7B50FF",
  "#2ABD13",
  "#000000",
  "#7E7E7E",
  "#B79BFF",
  "#8CE07F",
];

export const type = {
  metric: 28,
  body: 14,
  small: 13,
  caption: 12,
};

export const surfaceRadius = 24;

export const radius = {
  card: 24,
  popover: 24,
  sheet: 24,
  control: 999,
  field: 999,
  tile: 24,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const shadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.05,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 0 },
  elevation: 1,
};

export const controlShadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.05,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 1,
};

export const primaryShadow = {
  shadowColor: "#7B50FF",
  shadowOpacity: 0.28,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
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
