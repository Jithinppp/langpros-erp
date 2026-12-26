import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, GhostButton, PageHeader, Pill, Screen, Sheet, textStyles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { capabilities, roleLabel, roleSummary } from "@/lib/roles";
import { colors, shadow, spacing } from "@/lib/theme";

export default function ProfileScreen() {
  const { profile, user, refreshProfile, signOut } = useAuth();
  if (!profile || !user) return null;
  const caps = capabilities(profile.role);
  const displayName = profile.full_name?.trim() || user.email || "User";
  const initial = displayName.slice(0, 1).toUpperCase();

  const accessItems = [
    { enabled: caps.scanProject, label: "Project scanning", icon: "scan-outline" as const },
    { enabled: caps.lookup, label: "Global code lookup", icon: "search-outline" as const },
    { enabled: caps.projectPlanning, label: "Project planning", icon: "briefcase-outline" as const },
    { enabled: caps.inventoryManage, label: "Inventory management", icon: "cube-outline" as const },
    { enabled: caps.users, label: "User management", icon: "people-outline" as const },
  ].filter((item) => item.enabled);

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <PageHeader title="Profile" subtitle="Account and access" />

      <View style={styles.profileHead}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.name}>{profile.full_name ?? "Unnamed user"}</Text>
        <Text style={styles.email}>{user.email}</Text>
        <Pill label={roleLabel(profile.role)} tone="brand" />
      </View>

      <Sheet>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>Access on this account</Text>
        </View>
        {accessItems.map((item, index) => (
          <View
            key={item.label}
            style={[styles.accessRow, index === accessItems.length - 1 && { borderBottomWidth: 0 }]}
          >
            <View style={styles.accessIcon}>
              <Ionicons name={item.icon} size={17} color={colors.brand} />
            </View>
            <Text style={styles.accessLabel}>{item.label}</Text>
            <Ionicons name="checkmark-circle" size={19} color={colors.positive} />
          </View>
        ))}
        <Text style={styles.sheetNote}>{roleSummary(profile.role)}</Text>
      </Sheet>

      <Card style={styles.noteCard}>
        <View style={styles.noteRow}>
          <Ionicons name="lock-closed-outline" size={17} color={colors.muted} />
          <Text style={[textStyles.small, { flex: 1 }]}>
            Roles and user access are managed in the web app / database. The
            mobile app follows the same Supabase permissions.
          </Text>
        </View>
      </Card>

      <GhostButton
        label="Refresh profile"
        icon="refresh-outline"
        onPress={() => void refreshProfile()}
      />
      <GhostButton
        label="Sign out"
        icon="log-out-outline"
        onPress={() => void signOut()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileHead: {
    alignItems: "center",
    gap: 5,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: colors.card,
    marginBottom: spacing.xs,
    ...shadow,
  },
  avatarText: { fontSize: 30, fontWeight: "700", color: colors.onPrimary },
  name: { fontSize: 20, lineHeight: 25, fontWeight: "700", color: colors.ink },
  email: { fontSize: 12, lineHeight: 16, color: colors.quiet },
  sheetHead: {
    paddingHorizontal: spacing.md + 2,
    paddingTop: spacing.md + 4,
    paddingBottom: spacing.sm,
  },
  sheetTitle: { fontSize: 15, lineHeight: 20, fontWeight: "600", color: colors.ink },
  accessRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.soft,
  },
  accessIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  accessLabel: { flex: 1, fontSize: 14, fontWeight: "500", color: colors.ink },
  sheetNote: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  noteCard: { borderRadius: 22 },
  noteRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
