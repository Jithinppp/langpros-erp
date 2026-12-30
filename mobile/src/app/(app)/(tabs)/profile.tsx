import { useRefreshHandler } from "@/lib/refresh";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Card,
  Field,
  GhostButton,
  PageHeader,
  PrimaryButton,
  Screen,
  textStyles,
} from "@/components/ui";
import Text from "@/components/text";
import { useAuth } from "@/lib/auth";
import { capabilities, isTech, roleLabel, roleSummary } from "@/lib/roles";
import { colors, spacing } from "@/lib/theme";

export default function ProfileScreen() {
  const { profile, user, refreshProfile, signOut, updateName } = useAuth();
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  useRefreshHandler(refreshProfile);
  if (!profile || !user) return null;
  const caps = capabilities(profile.role);
  const displayName = profile.full_name?.trim() || user.email || "Account";
  const initial = displayName.slice(0, 1).toUpperCase();

  const startEditName = () => {
    setNameDraft(profile.full_name ?? "");
    setNameError(null);
    setEditingName(true);
  };

  const cancelEditName = () => {
    setEditingName(false);
    setNameError(null);
  };

  const saveName = async () => {
    if (savingName) return;
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError("Name is required.");
      return;
    }
    setSavingName(true);
    setNameError(null);
    try {
      const result = await updateName(trimmed);
      if (result.error) {
        setNameError(result.error);
        return;
      }
      setEditingName(false);
    } finally {
      setSavingName(false);
    }
  };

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
              {displayName}
            </Text>
            <Text style={styles.role} numberOfLines={1}>
              {roleLabel(profile.role)}
            </Text>
          </View>
          <Pressable
            onPress={startEditName}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edit name"
            style={({ pressed }) => [
              styles.editNameButton,
              pressed && { backgroundColor: colors.softHover },
            ]}
          >
            <Ionicons name="create-outline" size={18} color={colors.brand} />
          </Pressable>
        </View>

        {editingName ? (
          <View style={styles.editBlock}>
            <Field
              label="Full name"
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder="Your name"
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={120}
              returnKeyType="done"
              onSubmitEditing={() => void saveName()}
            />
            {nameError ? (
              <Text style={styles.editError}>{nameError}</Text>
            ) : null}
            <View style={styles.editActions}>
              <GhostButton
                label="Cancel"
                onPress={cancelEditName}
                disabled={savingName}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label={savingName ? "Saving…" : "Save name"}
                onPress={() => void saveName()}
                loading={savingName}
                disabled={!nameDraft.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : null}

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
          You can change your display name here. Email, roles and user access
          are managed by your administrator.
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
  editNameButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  editBlock: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  editError: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.negative,
  },
  editActions: {
    flexDirection: "row",
    gap: spacing.sm,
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
