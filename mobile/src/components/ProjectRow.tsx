import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusPill } from "@/components/ui";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, spacing } from "@/lib/theme";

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
        past && { opacity: 0.6 },
        pressed && { backgroundColor: colors.soft },
      ]}
    >
      <View style={styles.iconTile}>
        <Ionicons
          name={past ? "time-outline" : "briefcase-outline"}
          size={20}
          color={past ? colors.muted : colors.ink}
        />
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
        {assigned && <Text style={styles.assigned}>You&apos;re on it</Text>}
      </View>
      <View style={styles.trailing}>
        <StatusPill status={project.status} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    minHeight: 66,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.brandSoft,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  projectTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
    color: colors.ink,
  },
  meta: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  assigned: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 16,
    color: colors.brand,
    fontWeight: "800",
  },
  trailing: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
});
