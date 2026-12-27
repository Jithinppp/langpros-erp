import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter, useSegments } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useOnline } from "@/lib/network";
import { colors, floatingShadow, monoFont, radius, shadow, spacing, statusTone, toneColors, type Tone } from "@/lib/theme";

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
            automaticallyAdjustKeyboardInsets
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
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
}) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {back && (
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(app)/(tabs)/home"))}
            style={styles.backButton}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
        )}
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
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
  return <View style={[styles.sheet, style]}>{children}</View>;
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
    <View style={styles.segmentTrack}>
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
  return (
    <Pill
      label={label.charAt(0).toUpperCase() + label.slice(1)}
      tone={statusTone(status)}
    />
  );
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
        disabled && { opacity: 0.5 },
        style,
      ]}
      accessibilityRole="button"
    >
      {icon ? <Ionicons name={icon} size={17} color={colors.ink} /> : null}
      <Text style={styles.ghostButtonText}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  style,
  inputStyle,
  focusColor = colors.brand,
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
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={styles.searchField}>
      <Ionicons name="search" size={17} color={colors.quiet} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.quiet}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={placeholder}
        returnKeyType="search"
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
      <Text style={{ color: colors.negative, fontSize: 14 }}>{message}</Text>
    </View>
  );
}

export function SuccessBanner({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <View style={[styles.banner, { backgroundColor: colors.positiveSoft }]}>
      <Text style={{ color: colors.positive, fontSize: 14 }}>{message}</Text>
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
  icon = "file-tray-outline",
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
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={24} color={colors.brand} />
      </View>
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
}: {
  children: ReactNode;
  minWidth?: number;
}) {
  return (
    <View style={styles.tableShell}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ minWidth, flexGrow: 1 }}
      >
        <View style={{ minWidth, flex: 1 }}>{children}</View>
      </ScrollView>
    </View>
  );
}

export function TableHeadRow({ children }: { children: ReactNode }) {
  return <View style={tableStyles.headRow}>{children}</View>;
}

export function TableDataRow({
  children,
  onPress,
}: {
  children: ReactNode;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [tableStyles.row, pressed && { backgroundColor: colors.soft }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={tableStyles.row}>{children}</View>;
}

export const tableStyles = StyleSheet.create({
  th: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    color: colors.muted,
  },
  td: {
    fontSize: 14,
    lineHeight: 18,
    color: colors.ink,
  },
  tdMuted: {
    fontSize: 14,
    lineHeight: 18,
    color: colors.muted,
  },
  tdMono: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.brand,
    fontWeight: "600",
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    gap: spacing.sm,
  },
});

export const textStyles = StyleSheet.create({
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  muted: { fontSize: 14, lineHeight: 18, color: colors.muted },
  strong: { fontSize: 14, lineHeight: 20, color: colors.ink, fontWeight: "600" },
  section: { fontSize: 14, lineHeight: 18, color: colors.muted },
  mono: { fontSize: 14, lineHeight: 18, color: colors.brand, fontWeight: "600" },
  small: { fontSize: 12, lineHeight: 16, color: colors.muted },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  header: {
    paddingTop: spacing.xs,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  backButton: {
    width: 28,
    height: 32,
    marginLeft: -4,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "600",
    color: colors.ink,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 18,
    color: colors.muted,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.lg,
    ...shadow,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: radius.sheet,
    overflow: "hidden",
    ...shadow,
  },
  tableShell: {
    backgroundColor: colors.card,
    borderRadius: radius.sheet,
    overflow: "hidden",
    ...shadow,
  },
  segmentTrack: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    padding: 4,
    borderRadius: radius.control,
    backgroundColor: colors.soft,
    alignSelf: "flex-start",
  },
  segment: {
    minHeight: 40,
    minWidth: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.control,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    color: colors.muted,
  },
  segmentTextActive: {
    color: colors.onPrimary,
    fontWeight: "600",
  },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.tile,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  offlineText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    color: colors.warning,
  },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.control,
  },
  pillText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onPrimary,
  },
  ghostButton: {
    minHeight: 42,
    borderRadius: radius.control,
    backgroundColor: colors.soft,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  ghostButtonText: {
    fontSize: 14,
    fontWeight: "400",
    color: colors.ink,
  },
  fieldLabel: {
    fontSize: 14,
    lineHeight: 18,
    color: colors.muted,
    marginBottom: 6,
  },
  input: {
    minHeight: 42,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: "transparent",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 14,
    color: colors.ink,
    ...floatingShadow,
  },
  searchField: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 42,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    ...floatingShadow,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 14,
    color: colors.ink,
  },
  banner: {
    borderRadius: radius.tile,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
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
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  skeletonList: {
    backgroundColor: "transparent",
  },
  skeletonRow: {
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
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
  emptyTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
    textAlign: "center",
  },
  mutedText: {
    fontSize: 14,
    lineHeight: 18,
    color: colors.muted,
    textAlign: "center",
  },
  infoRow: {
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  infoLabel: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  infoValue: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
});
