import { StyleSheet, Text as RNText, type TextProps } from "react-native";
import { fonts } from "@/lib/theme";

function resolveFamily(weight: unknown): string {
  if (weight === undefined) return fonts.regular;
  if (weight === "bold") return fonts.medium;
  if (weight === "normal") return fonts.regular;
  const numeric = Number(weight);
  if (Number.isNaN(numeric)) return fonts.regular;
  if (numeric < 350) return fonts.light;
  if (numeric < 450) return fonts.regular;
  return fonts.medium;
}

// Applies Google Sans Flex to every Text. Existing fontWeight values map to the
// closest loaded static face so RN never falls back to the system font.
export default function Text({ style, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style);
  if (flat?.fontFamily) {
    return <RNText {...props} style={style} />;
  }
  return (
    <RNText
      {...props}
      style={[
        style,
        {
          fontFamily: resolveFamily(flat?.fontWeight),
          fontWeight: "normal",
        },
      ]}
    />
  );
}
