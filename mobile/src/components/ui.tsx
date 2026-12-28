import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter, useSegments } from "expo-router";
import { useState, type ReactNode, type Ref } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useOnline } from "@/lib/network";
import {
  colors,
  fonts,
  monoFont,
  primaryShadow,
  radius,
  shadow,
  spacing,
  statusTone,
  toneColors,
  type Tone,
} from "@/lib/theme";
import Text from "@/components/text";

export const orgName = process.env.EXPO_PUBLIC_ORG_NAME?.trim() || "LangPros";

export function OrgName() {
  return <Text style={styles.orgName}>{orgName}</Text>;
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <View style={styles.offlineBanner}>
      <Ionicons name="cloud-offline-outline" size={17} color={colors.warning} />
      <Text style={styles.offlineText}>
        You&apos;re offline — the app needs internet to load or update gear.
      </Text>
    </View>
  );
}

export function Screen({
  children,
  scroll = true,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const online = useOnline();
  const segments = useSegments();
  const inTabs = segments.some((segment) => String(segment) === "(tabs)");
  const bottomPad = inTabs ? spacing.xl : spacing.xxl;
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(123, 80, 255, 0.20)", "rgba(123, 80, 255, 0.06)", "rgba(245, 245, 245, 0)"]}
        locations={[0, 0.45, 1]}
        style={styles.glowBackdrop}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[{ paddingBottom: bottomPad }, styles.content, contentStyle]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {!online && <OfflineBanner />}
            {children}
          </ScrollView>
        ) : (
          <View style={[{ paddingBottom: bottomPad }, styles.flex, styles.content, contentStyle]}>
            {!online && <OfflineBanner />}
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function PageHeader({
  title,
  subtitle,
  back = false,
  onBack,
  right,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  compact?: boolean;
}) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {back && (
          <Pressable
            onPress={() =>
              onBack
                ? onBack()
                : router.canGoBack()
                  ? router.back()
                  : router.replace("/(app)/(tabs)/home")
            }
            style={styles.backButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
        )}
        <View style={styles.flex}>
          <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, compact && styles.subtitleCompact]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {right}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.85 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Sheet({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={styles.sheetShadow}>
      <View style={[styles.sheet, style]}>{children}</View>
    </View>
  );
}

export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmentRow}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && styles.segmentActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Pill({
  label,
  tone = "muted",
}: {
  label: string;
  tone?: Tone;
}) {
  const pair = toneColors[tone];
  return (
    <View style={[styles.pill, { backgroundColor: pair.bg }]}>
      <Text style={[styles.pillText, { color: pair.fg }]}>{label}</Text>
    </View>
  );
}

export function StatusPill({ status }: { status: string | null | undefined }) {
  if (!status) return null;
  const label = status.replace(/_/g, " ");
  return <Pill label={label} tone={statusTone(status)} />;
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.primaryButton,
        (disabled || loading) && { opacity: 0.55 },
        pressed && { backgroundColor: colors.primaryHover },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading }}
    >
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={colors.onPrimary} /> : null}
          <Text style={styles.primaryButtonText}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function GhostButton({
  label,
  onPress,
  icon,
  style,
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.ghostButton,
        pressed && { backgroundColor: colors.softHover },
        disabled && { opacity: 0.55 },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      {icon ? <Ionicons name={icon} size={17} color={colors.inkBlack} /> : null}
      <Text style={styles.ghostButtonText}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  style,
  inputStyle,
  focusColor = colors.link,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  label?: string;
  inputStyle?: StyleProp<TextStyle>;
  focusColor?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style as StyleProp<ViewStyle>}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.quiet}
        style={[
          styles.input,
          inputStyle,
          focused && { borderColor: focusColor },
        ]}
        autoCapitalize="none"
        {...props}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        accessibilityLabel={props.accessibilityLabel ?? label ?? props.placeholder}
      />
    </View>
  );
}

export function SearchField({
  value,
  onChangeText,
  placeholder = "Search",
  inputRef,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  inputRef?: Ref<TextInputInstance>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.searchField, focused && { borderColor: colors.link }]}>
      <Ionicons name="search" size={17} color={colors.icon} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.quiet}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.searchInput}
      />
      {value.length > 0 && (
        <Pressable
          onPress={() => onChangeText("")}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Ionicons name="close-circle" size={18} color={colors.quiet} />
        </Pressable>
      )}
    </View>
  );
}

export function ErrorBanner({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <View style={[styles.banner, { backgroundColor: colors.negativeSoft }]}>
      <Text style={[styles.bannerText, { color: colors.negative }]}>{message}</Text>
    </View>
  );
}

export function SuccessBanner({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <View style={[styles.banner, { backgroundColor: colors.positiveSoft }]}>
      <Text style={[styles.bannerText, { color: colors.positive }]}>{message}</Text>
    </View>
  );
}

export function LoadingView({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.brand} />
      <Text style={styles.mutedText}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  hint,
  actionLabel,
  onAction,
}: {
  title: string;
  hint?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={styles.mutedText}>{hint}</Text> : null}
      {actionLabel && onAction ? (
        <GhostButton
          label={actionLabel}
          onPress={onAction}
          style={{ marginTop: spacing.md, minWidth: 150 }}
        />
      ) : null}
    </View>
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.skeletonList} accessibilityLabel="Loading list">
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.skeletonRow}>
          <View style={styles.skeletonBubble} />
          <View style={{ flex: 1, gap: spacing.sm }}>
            <View style={[styles.skeletonBar, { width: "38%" }]} />
            <View style={[styles.skeletonBar, { width: "78%", height: 14 }]} />
            <View style={[styles.skeletonBar, { width: "55%" }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export function TableShell({
  children,
  minWidth = 720,
  fixedWidth = false,
  padded = false,
}: {
  children: ReactNode;
  minWidth?: number;
  fixedWidth?: boolean;
  padded?: boolean;
}) {
  return (
    <View style={styles.tableShellShadow}>
      <View style={[styles.tableShell, padded && styles.tableShellPadded]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ minWidth, flexGrow: 1 }}
        >
          <View style={fixedWidth ? { width: minWidth } : { minWidth, flex: 1 }}>
            {children}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

export function TableHeadRow({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[tableStyles.headRow, style]}>{children}</View>;
}

export function TableDataRow({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [
          tableStyles.row,
          style,
          pressed && { backgroundColor: colors.soft },
        ]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[tableStyles.row, style]}>{children}</View>;
}

export const tableStyles = StyleSheet.create({
  th: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.muted,
  },
  td: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  tdMuted: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  tdMono: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.brand,
    fontWeight: "500",
    fontFamily: monoFont,
  },
  tdSub: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 48,
    gap: spacing.sm,
  },
});

export const textStyles = StyleSheet.create({
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  strong: { fontSize: 14, lineHeight: 20, color: colors.ink, fontWeight: "500" },
  section: { fontSize: 13, lineHeight: 17, color: colors.muted },
  mono: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.brand,
    fontWeight: "500",
    fontFamily: monoFont,
  },
  small: { fontSize: 13, lineHeight: 17, color: colors.muted },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  glowBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 360,
  },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  orgName: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "500",
    letterSpacing: -0.18,
    color: colors.inkBlack,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: -8,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "500",
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  subtitleCompact: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 17,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.lg,
    ...shadow,
  },
  sheetShadow: {
    backgroundColor: colors.card,
    borderRadius: radius.sheet,
    ...shadow,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: radius.sheet,
    overflow: "hidden",
  },
  tableShellShadow: {
    backgroundColor: colors.card,
    borderRadius: radius.sheet,
    borderWidth: 1,
    borderColor: colors.line,
  },
  tableShell: {
    backgroundColor: colors.card,
    borderRadius: radius.sheet,
    overflow: "hidden",
  },
  tableShellPadded: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  segmentRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },
  segment: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  segmentText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.ink,
  },
  segmentTextActive: {
    color: colors.onPrimary,
  },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  offlineText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.warning,
  },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: radius.control,
  },
  pillText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    textTransform: "capitalize",
  },
  primaryButton: {
    minHeight: 44,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    ...primaryShadow,
  },
  primaryButtonText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.onPrimary,
  },
  ghostButton: {
    minHeight: 44,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  ghostButtonText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.inkBlack,
  },
  fieldLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "400",
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 44,
    borderRadius: radius.field,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    fontFamily: fonts.regular,
  },
  searchField: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 44,
    borderRadius: radius.field,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 14,
    color: colors.ink,
    fontFamily: fonts.regular,
  },
  banner: {
    borderRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  bannerText: {
    fontSize: 14,
    lineHeight: 20,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    padding: spacing.xl,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    paddingHorizontal: spacing.lg,
  },
  emptyTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
    textAlign: "center",
  },
  mutedText: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: "center",
  },
  skeletonList: {
    gap: spacing.md,
  },
  skeletonRow: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    ...shadow,
  },
  skeletonBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.soft,
  },
  skeletonBar: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.soft,
  },
  infoRow: {
    paddingVertical: spacing.sm,
  },
  infoLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.muted,
  },
  infoValue: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
});
