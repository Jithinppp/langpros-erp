import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pill } from "@/components/ui";
import Text from "@/components/text";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

export default function ProjectCard({
  project,
  assigned = false,
  past = false,
  onPress,
}: {
  project: ProjectSummary;
  assigned?: boolean;
  past?: boolean;
  onPress: () => void;
}) {
  const eventLabel = project.event_name ?? project.clients?.name ?? "Project";
  const client = project.clients?.name;
  const venue = [
    project.venues?.name ?? project.venue,
    project.hall_name,
    project.address,
    project.city,
  ]
    .filter(Boolean)
    .join(", ");
  const dateRange = `${formatWhen(project.load_in_date ?? project.event_start_date)} → ${formatWhen(project.load_out_date ?? project.event_end_date)}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${project.job_id} ${eventLabel}`}
      style={({ pressed }) => [
        styles.card,
        past && { opacity: 0.75 },
        pressed && { opacity: 0.88 },
      ]}
    >
      <View style={styles.titleBlock}>
        <View style={styles.jobRow}>
          <Ionicons name="barcode-outline" size={14} color={colors.brand} />
          <Text style={styles.jobId} numberOfLines={1}>
            {project.job_id}
          </Text>
          {assigned && <Pill label="You're on it" tone="info" />}
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {eventLabel}
        </Text>
        {client && client !== eventLabel && (
          <Text style={styles.client} numberOfLines={1}>
            {client}
          </Text>
        )}
      </View>

      <View style={styles.divider} />

      <View style={styles.detailsRow}>
        <View style={styles.details}>
          {project.project_types?.name ? (
            <View style={styles.detailRow}>
              <Ionicons
                name="briefcase-outline"
                size={14}
                color={colors.muted}
              />
              <Text style={styles.detailStrong} numberOfLines={1}>
                {project.project_types.name}
              </Text>
            </View>
          ) : null}
          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={14} color={colors.muted} />
            <Text style={styles.detail} numberOfLines={1}>
              {dateRange}
            </Text>
          </View>
          {venue ? (
            <View style={[styles.detailRow, styles.detailRowTop]}>
              <Ionicons
                name="location-outline"
                size={14}
                color={colors.muted}
              />
              <Text style={styles.detailMuted} numberOfLines={2}>
                {venue}
              </Text>
            </View>
          ) : null}
        </View>
        <Ionicons
          name="arrow-forward"
          size={18}
          color={colors.ink}
          style={styles.arrow}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 28,
    padding: spacing.xl,
    shadowColor: "#000000",
    shadowOpacity: 0.04,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
    elevation: 1,
  },
  titleBlock: {
    gap: 4,
  },
  jobRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 2,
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
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "500",
    letterSpacing: -0.2,
    color: colors.ink,
  },
  client: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    letterSpacing: -0.15,
    color: colors.ink,
  },
  divider: {
    height: 1,
    backgroundColor: colors.softHover,
    marginVertical: spacing.lg,
  },
  detailsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.md,
  },
  details: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  detailRowTop: {
    alignItems: "flex-start",
  },
  detailStrong: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.ink,
  },
  detail: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  detailMuted: {
    flex: 1,
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  arrow: {
    marginBottom: 2,
  },
});
