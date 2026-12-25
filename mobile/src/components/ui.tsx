import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useOnline } from "@/lib/network";
import { colors, radius, shadow, spacing, statusTone, toneColors, type Tone } from "@/lib/theme";

const hit = { top: 8, bottom: 8, left: 8, right: 8 };

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <View style={styles.offlineBanner}>
      <Ionicons name="cloud-offline-outline" size={17} color={colors.warning} />
      <Text style={styles.offlineText}>
        You&apos;re offline — connect to load or update gear.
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
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!online && <OfflineBanner />}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.content, contentStyle]}>
          {!online && <OfflineBanner />}
          {children}
        </View>
      )}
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
            hitSlop={hit}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={21} color={colors.ink} />
          </Pressable>
        )}
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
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
        style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.82 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ListGroup({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.listGroup, style]}>{children}</View>;
}

export function ListRow({
  icon,
  title,
  subtitle,
  right,
  onPress,
  last = false,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const content = (
    <>
      {icon ? (
        <View style={styles.listIcon}>
          <Ionicons name={icon} size={18} color={colors.brand} />
        </View>
      ) : null}
      <View style={styles.flex}>
        <Text style={styles.listTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.listSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {onPress ? (
        <Ionicons name="chevron-forward" size={17} color={colors.quiet} />
      ) : null}
    </>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.listRow,
          !last && styles.listRowDivider,
          pressed && { backgroundColor: colors.soft },
        ]}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View style={[styles.listRow, !last && styles.listRowDivider]}>{content}</View>
  );
}

export function Pill({ label, tone = "muted" }: { label: string; tone?: Tone }) {
  const pair = toneColors[tone];
  return (
    <View style={[styles.pill, { backgroundColor: pair.bg }]}>
      <Text style={[styles.pillText, { color: pair.fg }]} numberOfLines={1}>
        {label}
      </Text>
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
        (disabled || loading) && { opacity: 0.5 },
        pressed && { backgroundColor: colors.primaryHover },
        style,
      ]}
      accessibilityRole="button"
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
        disabled && { opacity: 0.45 },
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
  ...props
}: TextInputProps & { label?: string }) {
  return (
    <View style={style as StyleProp<ViewStyle>}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.quiet}
        style={styles.input}
        autoCapitalize="none"
        {...props}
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
        style={styles.searchInput}
      />
      {value.length > 0 && (
        <Pressable
          onPress={() => onChangeText("")}
          hitSlop={hit}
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
      <Text style={{ color: colors.negative, fontSize: 13, lineHeight: 18 }}>{message}</Text>
    </View>
  );
}

export function SuccessBanner({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <View style={[styles.banner, { backgroundColor: colors.positiveSoft }]}>
      <Text style={{ color: colors.positive, fontSize: 13, lineHeight: 18 }}>{message}</Text>
    </View>
  );
}

export function LoadingView({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={styles.skeletonSheet}>
        {[0.9, 0.65, 0.8].map((width, index) => (
          <View
            key={index}
            style={[
              styles.skeletonRow,
              index === 2 && { borderBottomWidth: 0 },
            ]}
          >
            <View style={styles.skeletonMain}>
              <View style={[styles.skeletonBar, { width: `${width * 100}%` }]} />
              <View style={[styles.skeletonBarSmall, { width: `${width * 55}%` }]} />
            </View>
            <View style={styles.skeletonPill} />
          </View>
        ))}
      </View>
      <Text style={styles.mutedText}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name="file-tray-outline" size={22} color={colors.quiet} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={styles.mutedText}>{hint}</Text> : null}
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
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "600",
    color: colors.muted,
  },
  td: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  tdMuted: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  tdMono: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.brand,
    fontWeight: "600",
    fontFamily: "Courier",
  },
  tdSub: {
    marginTop: 1,
    fontSize: 11,
    lineHeight: 15,
    color: colors.quiet,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.page,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairlineStrong,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    minHeight: 46,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
    gap: spacing.sm,
  },
});

export const textStyles = StyleSheet.create({
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  muted: { fontSize: 13, lineHeight: 18, color: colors.muted },
  strong: { fontSize: 14, lineHeight: 20, color: colors.ink, fontWeight: "600" },
  section: { fontSize: 12, lineHeight: 16, color: colors.muted, fontWeight: "600" },
  mono: { fontSize: 12, lineHeight: 17, color: colors.brand, fontWeight: "600", fontFamily: "Courier" },
  small: { fontSize: 12, lineHeight: 16, color: colors.muted },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    paddingBottom: 96,
    gap: 14,
  },
  header: {
    paddingTop: spacing.sm,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: radius.control,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  title: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "600",
    color: colors.ink,
    letterSpacing: -0.2,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 14,
    ...shadow,
  },
  listGroup: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: "hidden",
    ...shadow,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: spacing.md,
  },
  listRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  listIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  listTitle: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "600",
    color: colors.ink,
  },
  listSubtitle: {
    marginTop: 1,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.control,
    maxWidth: "100%",
  },
  pillText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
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
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },
  fieldLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.muted,
    marginBottom: 6,
  },
  input: {
    minHeight: 44,
    borderRadius: radius.field,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.ink,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },
  searchField: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 42,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 14,
    color: colors.ink,
  },
  banner: {
    borderRadius: radius.tile,
    paddingHorizontal: 14,
    paddingVertical: 10,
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
    fontSize: 12,
    lineHeight: 17,
    color: colors.warning,
    fontWeight: "500",
  },
  loading: {
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  skeletonSheet: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  skeletonMain: { flex: 1, gap: 7 },
  skeletonBar: {
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.soft,
  },
  skeletonBarSmall: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.soft,
  },
  skeletonPill: {
    width: 60,
    height: 20,
    borderRadius: 999,
    backgroundColor: colors.soft,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl,
    gap: spacing.xs,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
    textAlign: "center",
  },
  mutedText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
    textAlign: "center",
  },
  infoRow: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  infoLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    color: colors.muted,
  },
  infoValue: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  tableShell: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    ...shadow,
  },
});
