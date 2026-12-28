import { Pressable, StyleSheet, View } from "react-native";
import { StatusPill } from "@/components/ui";
import Text from "@/components/text";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

export default function DashboardProjectCard({
  project,
  onPress,
}: {
  project: ProjectSummary;
  onPress: () => void;
}) {
  const eventLabel =
    project.event_name ?? project.clients?.name ?? "Project";
  const chips = [
    project.clients?.name,
    project.venues?.name ?? project.venue,
  ].filter((value): value is string => Boolean(value) && value !== eventLabel);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${project.job_id} ${eventLabel}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.topRow}>
        <Text style={styles.jobId} numberOfLines={1}>
          {project.job_id}
        </Text>
        <StatusPill status={project.status} />
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {eventLabel}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {formatWhen(project.load_in_date ?? project.event_start_date)} →{" "}
        {formatWhen(project.load_out_date ?? project.event_end_date)}
      </Text>
      {chips.length > 0 && (
        <View style={styles.chipsRow}>
          {chips.slice(0, 2).map((chip) => (
            <View key={chip} style={styles.chip}>
              <Text style={styles.chipText} numberOfLines={1}>
                {chip}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    gap: 4,
    shadowColor: "#000000",
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 1,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  jobId: {
    flexShrink: 1,
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.brand,
  },
  title: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  meta: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: -0.2,
    color: colors.muted,
    fontVariant: ["tabular-nums"],
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  chip: {
    maxWidth: "100%",
    backgroundColor: colors.soft,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
});
