export const colors = {
  page: "#FAF9F9",
  card: "#FFFFFF",
  ink: "#1F1F1F",
  inkBlack: "#0F1113",
  muted: "#444746",
  quiet: "#737373",
  soft: "#F2F0F0",
  softHover: "#E8E6E6",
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

export const radius = {
  card: 28,
  popover: 24,
  control: 999,
  field: 999,
  tile: 18,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const shadow = {
  shadowColor: "#000",
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 4 },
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
