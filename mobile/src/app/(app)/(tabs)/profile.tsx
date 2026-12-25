import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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

  return (
    <Screen>
      <PageHeader title="Profile" subtitle="Account and access" />

      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.name}>{profile.full_name ?? "Unnamed user"}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Pill label={roleLabel(profile.role)} tone="brand" />
        </View>
      </Card>
      <Text style={textStyles.muted}>{roleSummary(profile.role)}</Text>

      <Card>
        <Text style={styles.sectionTitle}>Access on this account</Text>
        <Text style={textStyles.muted}>
          {[
            caps.scanProject ? "Project scanning" : null,
            caps.lookup ? "Global code lookup" : null,
            caps.projectPlanning ? "Project planning" : null,
            caps.inventoryManage ? "Inventory management" : null,
            caps.users ? "User management" : null,
          ]
            .filter(Boolean)
            .join(" · ") || "Read-only access"}
        </Text>
        <View style={styles.note}>
          <Ionicons name="lock-closed-outline" size={16} color={colors.muted} />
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
  profileCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 22, fontWeight: "700", color: colors.onPrimary },
  name: { fontSize: 19, fontWeight: "600", color: colors.ink },
  email: { fontSize: 12, lineHeight: 16, fontWeight: "400", color: colors.quiet },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  note: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
});
