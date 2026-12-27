import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, GhostButton, PageHeader, Pill, Screen, textStyles } from "@/components/ui";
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

      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text style={styles.name} numberOfLines={1}>
            {profile.full_name ?? "Unnamed user"}
          </Text>
          <Text style={styles.email} numberOfLines={1} ellipsizeMode="middle">
            {user.email}
          </Text>
          <Pill label={roleLabel(profile.role)} tone="brand" />
        </View>
      </Card>

      <Card style={{ gap: spacing.xs }}>
        <Text style={styles.sectionTitle}>Access on this account</Text>
        {accessItems.map((item) => (
          <View key={item.label} style={styles.accessRow}>
            <View style={styles.accessIcon}>
              <Ionicons name={item.icon} size={18} color={colors.brand} />
            </View>
            <Text style={styles.accessLabel}>{item.label}</Text>
            <Ionicons name="checkmark-circle" size={20} color={colors.positive} />
          </View>
        ))}
        <Text style={styles.roleSummary}>{roleSummary(profile.role)}</Text>
      </Card>

      <View style={styles.noteRow}>
        <Ionicons name="lock-closed-outline" size={16} color={colors.muted} />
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
  profileCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "600", color: colors.brand },
  name: { fontSize: 20, lineHeight: 25, fontWeight: "600", color: colors.ink },
  email: { fontSize: 12, lineHeight: 16, color: colors.quiet },
  sectionTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.ink,
    paddingBottom: spacing.xs,
  },
  accessRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  accessIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  accessLabel: { flex: 1, fontSize: 14, lineHeight: 18, color: colors.ink },
  roleSummary: { paddingTop: spacing.sm, fontSize: 12, lineHeight: 16, color: colors.muted },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
});
