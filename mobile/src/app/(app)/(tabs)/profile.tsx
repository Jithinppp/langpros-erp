import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GhostButton, PageHeader, Pill, Screen, Sheet, textStyles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { capabilities, roleLabel, roleSummary } from "@/lib/roles";
import { colors, spacing } from "@/lib/theme";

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
          <Text style={styles.sectionTitle}>Access on this account</Text>
        </View>
        {accessItems.map((item, index) => (
          <View
            key={item.label}
            style={[
              styles.accessRow,
              index === accessItems.length - 1 && { borderBottomWidth: 0 },
            ]}
          >
            <View style={styles.accessIcon}>
              <Ionicons name={item.icon} size={19} color={colors.ink} />
            </View>
            <Text style={styles.accessLabel}>{item.label}</Text>
            <Ionicons name="checkmark-circle" size={20} color={colors.positive} />
          </View>
        ))}
        <Text style={styles.sheetNote}>{roleSummary(profile.role)}</Text>
      </Sheet>

      <View style={styles.noteRow}>
        <Ionicons name="lock-closed-outline" size={17} color={colors.muted} />
        <Text style={[textStyles.small, { flex: 1 }]}>
          Roles and user access are managed in the web app / database. The
          mobile app follows the same Supabase permissions.
        </Text>
      </View>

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
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  avatarText: { fontSize: 36, lineHeight: 42, fontWeight: "800", color: colors.ink },
  name: { fontSize: 20, lineHeight: 25, fontWeight: "800", color: colors.ink },
  email: { fontSize: 12, lineHeight: 16, color: colors.quiet },
  sheetHead: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  sectionTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
    color: colors.ink,
  },
  accessRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  accessIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  accessLabel: { flex: 1, fontSize: 14, lineHeight: 18, color: colors.ink, fontWeight: "800" },
  sheetNote: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
});
