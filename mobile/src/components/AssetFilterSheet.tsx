import { useMemo, type ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/text";
import {
  GhostButton,
  PrimaryButton,
  SegmentedPills,
} from "@/components/ui";
import {
  subtreeIds,
  type AssetFilters,
} from "@/lib/asset-filters";
import type { AssetFilterOptions } from "@/lib/data";
import { colors, spacing } from "@/lib/theme";

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "available", label: "Available" },
  { value: "checked_out", label: "Checked out" },
  { value: "in_repair", label: "In repair" },
  { value: "retired", label: "Retired" },
  { value: "missing", label: "Missing" },
];

const STOCK_OPTIONS = [
  { value: "", label: "All stock" },
  { value: "1", label: "Low stock" },
];

function Section({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{label}</Text>
      {children}
    </View>
  );
}

export default function AssetFilterSheet({
  visible,
  filters,
  options,
  onChange,
  onClear,
  onClose,
}: {
  visible: boolean;
  filters: AssetFilters;
  options: AssetFilterOptions | null;
  onChange: (patch: Partial<AssetFilters>) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const categoryScope = useMemo(
    () =>
      filters.category && options
        ? new Set(subtreeIds(options.categories, filters.category))
        : null,
    [filters.category, options],
  );
  const modelOptions = useMemo(() => {
    const models = options?.models ?? [];
    return [
      { value: "", label: "All models" },
      ...models
        .filter(
          (model) =>
            !categoryScope ||
            (model.categoryId != null && categoryScope.has(model.categoryId)),
        )
        .map((model) => ({ value: model.id, label: model.label })),
    ];
  }, [options, categoryScope]);

  const categoryOptions = [
    { value: "", label: "All categories" },
    ...(options?.categories ?? []).map((category) => ({
      value: category.id,
      label: category.label,
    })),
  ];
  const locationOptions = [
    { value: "", label: "All locations" },
    { value: "none", label: "No location" },
    ...(options?.locations ?? []).map((location) => ({
      value: location.id,
      label: location.label,
    })),
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close filters"
        />
        <View
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Filters</Text>
            <Pressable
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              hitSlop={8}
            >
              <Ionicons name="close" size={20} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Section label="Status">
              <SegmentedPills
                value={filters.status}
                onChange={(status) => onChange({ status })}
                options={STATUS_OPTIONS}
              />
            </Section>

            <Section label="Stock">
              <SegmentedPills
                value={filters.low ? "1" : ""}
                onChange={(value) => onChange({ low: value === "1" })}
                options={STOCK_OPTIONS}
              />
            </Section>

            <Section label="Category">
              <SegmentedPills
                value={filters.category}
                onChange={(category) => onChange({ category })}
                options={categoryOptions}
              />
            </Section>

            <Section label="Model">
              <SegmentedPills
                value={filters.model}
                onChange={(model) => onChange({ model })}
                options={modelOptions}
              />
            </Section>

            <Section label="Location">
              <SegmentedPills
                value={filters.location}
                onChange={(location) => onChange({ location })}
                options={locationOptions}
              />
            </Section>
          </ScrollView>

          <View style={styles.footer}>
            <GhostButton
              label="Clear all"
              onPress={onClear}
              style={styles.footerButton}
            />
            <PrimaryButton
              label="Done"
              onPress={onClose}
              style={styles.footerButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 17, 19, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "86%",
    backgroundColor: colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "500",
    color: colors.ink,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.muted,
  },
  footer: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  footerButton: {
    flex: 1,
  },
});
