import { Pressable, StyleSheet, View } from "react-native";
import { Pill, StatusPill } from "@/components/ui";
import Text from "@/components/text";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

export default function ProjectRow({
  project,
  assigned = false,
  past = false,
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
        past && { opacity: 0.75 },
        pressed && { backgroundColor: colors.soft },
      ]}
    >
      <View style={styles.topLine}>
        <Text style={[styles.jobId, past && { color: colors.muted }]}>
          {project.job_id}
        </Text>
        <StatusPill status={project.status} />
      </View>
      <Text
        style={[styles.projectTitle, past && { color: colors.muted }]}
        numberOfLines={2}
      >
        {[project.clients?.name, project.event_name].filter(Boolean).join(" · ") || "—"}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {formatWhen(project.load_in_date ?? project.event_start_date)} →{" "}
        {formatWhen(project.load_out_date ?? project.event_end_date)}
      </Text>
      {assigned && (
        <View style={styles.assignedRow}>
          <Pill label="you're on it" tone="info" />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 4,
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
  },
  topLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  jobId: {
    fontFamily: monoFont,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.brand,
  },
  projectTitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
    fontVariant: ["tabular-nums"],
  },
  assignedRow: {
    marginTop: 4,
  },
});
