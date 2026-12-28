import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "@/components/text";
import { colors, shadow, spacing } from "@/lib/theme";

export default function AccountHeader({
  displayName,
  initial,
  onSearch,
  onCalendar,
}: {
  displayName: string;
  initial: string;
  onSearch?: () => void;
  onCalendar?: () => void;
}) {
  return (
    <View style={styles.topBar}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
      <Text style={styles.hi} numberOfLines={1}>
        Hi {displayName}
      </Text>
      {onSearch || onCalendar ? (
        <View style={styles.actions}>
          {onSearch ? (
            <Pressable
              onPress={onSearch}
              accessibilityRole="button"
              accessibilityLabel="Search"
              style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="search-outline" size={21} color={colors.ink} />
            </Pressable>
          ) : null}
          {onCalendar ? (
            <Pressable
              onPress={onCalendar}
              accessibilityRole="button"
              accessibilityLabel="Open calendar"
              style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="calendar-outline" size={21} color={colors.ink} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.brand,
  },
  hi: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
});
