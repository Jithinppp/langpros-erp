import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { Card, GhostButton, PageHeader, Pill, Screen, textStyles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { capabilities, roleLabel, roleSummary } from "@/lib/roles";
import { colors, spacing } from "@/lib/theme";

export default function MoreScreen() {
  const { profile, user, refreshProfile, signOut } = useAuth();
  const router = useRouter();
  if (!profile || !user) return null;
  const caps = capabilities(profile.role);

  const links = [
    { label: "Assets", icon: "cube-outline" as const, href: "/(app)/assets" },
    { label: "Kits", icon: "albums-outline" as const, href: "/(app)/kits" },
    { label: "Numbered units", icon: "pricetags-outline" as const, href: "/(app)/units" },
    { label: "Flight cases", icon: "briefcase-outline" as const, href: "/(app)/cases" },
  ];

  return (
    <Screen>
      <PageHeader title="More" subtitle="Account, role and gear reference" />

      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(profile.full_name ?? user.email ?? "?").slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.name}>{profile.full_name ?? "Unnamed user"}</Text>
          <Text style={textStyles.muted}>{user.email}</Text>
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
        <Text style={[textStyles.small, { marginTop: spacing.sm }]}>
          Role changes are managed in the web app / database; the mobile app
          follows the same Supabase permissions.
        </Text>
      </Card>

      <View style={styles.links}>
        {links.map((link) => (
          <Card
            key={link.href}
            onPress={() => router.push(link.href as never)}
            style={styles.linkCard}
          >
            <Ionicons name={link.icon} size={21} color={colors.brand} />
            <Text style={styles.linkText}>{link.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.quiet} />
          </Card>
        ))}
      </View>

      <GhostButton label="Refresh profile" icon="refresh-outline" onPress={() => void refreshProfile()} />
      <GhostButton label="Sign out" icon="log-out-outline" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "700", color: colors.onPrimary },
  name: { fontSize: 18, fontWeight: "600", color: colors.ink },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  links: { gap: spacing.sm },
  linkCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  linkText: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
});
