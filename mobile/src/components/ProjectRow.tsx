import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusPill } from "@/components/ui";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

export default function ProjectRow({
  project,
  assigned = false,
  past = false,
  last = false,
  onPress,
}: {
  project: ProjectSummary;
  assigned?: boolean;
  past?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${project.job_id} ${[project.clients?.name, project.event_name].filter(Boolean).join(" ")}`}
      style={({ pressed }) => [
        styles.row,
        last && { borderBottomWidth: 0 },
        past && { opacity: 0.62 },
        pressed && { backgroundColor: colors.soft },
      ]}
    >
      <View style={styles.iconTile}>
        <Ionicons name="briefcase-outline" size={19} color={colors.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={[styles.projectTitle, past && { color: colors.muted }]}
          numberOfLines={1}
        >
          {[project.clients?.name, project.event_name].filter(Boolean).join(" · ") || "—"}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {project.job_id} · {formatWhen(project.load_in_date ?? project.event_start_date)} →{" "}
          {formatWhen(project.load_out_date ?? project.event_end_date)}
        </Text>
        {assigned && (
          <View style={styles.assignedRow}>
            <Ionicons name="person-outline" size={12} color={colors.positive} />
            <Text style={styles.assigned}>You&apos;re on it</Text>
          </View>
        )}
      </View>
      <StatusPill status={project.status} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 72,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.limeSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  projectTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
    color: colors.ink,
  },
  meta: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
    fontFamily: monoFont,
  },
  assignedRow: { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 4 },
  assigned: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: colors.positive },
});
