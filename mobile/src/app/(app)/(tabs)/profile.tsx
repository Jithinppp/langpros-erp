import { useRefreshHandler } from "@/lib/refresh";
import { StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, GhostButton, PageHeader, Screen, textStyles } from "@/components/ui";
import Text from "@/components/text";
import { useAuth } from "@/lib/auth";
import { capabilities, isTech, roleLabel, roleSummary } from "@/lib/roles";
import { colors, spacing } from "@/lib/theme";

export default function ProfileScreen() {
  const { profile, user, refreshProfile, signOut } = useAuth();
  useRefreshHandler(refreshProfile);
  if (!profile || !user) return null;
  const caps = capabilities(profile.role);
  const displayName = profile.full_name?.trim() || user.email || "Account";
  const initial = displayName.slice(0, 1).toUpperCase();

  const accessItems = [
    { enabled: true, label: isTech(profile.role) ? "Dashboard & assigned projects" : "Dashboard & projects", icon: "grid-outline" as const },
    { enabled: caps.scanProject, label: "Project gear scanning", icon: "scan-outline" as const },
    { enabled: caps.lookup, label: "Global code lookup", icon: "search-outline" as const },
    { enabled: true, label: "Inventory", icon: "cube-outline" as const },
  ].filter((item) => item.enabled);
  const webOnly = [
    caps.projectPlanning ? "project planning & editing" : null,
    caps.inventoryManage ? "inventory management" : null,
    caps.users ? "user access management (planned)" : null,
  ].filter(Boolean);

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <PageHeader title="Profile" />

      <Card>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.name} numberOfLines={1}>
              {profile.full_name ?? "Account"}
            </Text>
            <Text style={styles.role} numberOfLines={1}>
              {roleLabel(profile.role)}
            </Text>
          </View>
        </View>

        <View style={styles.details}>
          <View>
            <Text style={styles.detailLabel}>Email</Text>
            <Text style={styles.detailValue} numberOfLines={1} ellipsizeMode="middle">
              {user.email}
            </Text>
          </View>
          <View>
            <Text style={styles.detailLabel}>Role</Text>
            <Text style={styles.detailValue}>{roleLabel(profile.role)}</Text>
          </View>
        </View>
      </Card>

      <Card style={{ gap: spacing.xs }}>
        <Text style={styles.sectionTitle}>Access on this account</Text>
        {accessItems.map((item) => (
          <View key={item.label} style={styles.accessRow}>
            <Ionicons name={item.icon} size={18} color={colors.brand} />
            <Text style={styles.accessLabel}>{item.label}</Text>
            <Ionicons name="checkmark-circle" size={20} color={colors.positive} />
          </View>
        ))}
        <Text style={styles.roleSummary}>{roleSummary(profile.role)}</Text>
        {webOnly.length > 0 ? (
          <Text style={styles.roleSummary}>
            In the web app: {webOnly.join(" · ")}.
          </Text>
        ) : null}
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
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.brand,
  },
  name: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "500",
    letterSpacing: -0.34,
    color: colors.ink,
  },
  role: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  details: {
    marginTop: spacing.xxl,
    gap: spacing.lg,
  },
  detailLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.muted,
  },
  detailValue: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
    paddingBottom: spacing.xs,
  },
  accessRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 40,
  },
  accessLabel: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  roleSummary: {
    paddingTop: spacing.xs,
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
});
