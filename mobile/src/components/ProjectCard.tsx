import { Pressable, StyleSheet, View } from "react-native";
import { Pill, StatusPill } from "@/components/ui";
import Text from "@/components/text";
import type { ProjectSummary } from "@/lib/data";
import { colors, monoFont, spacing } from "@/lib/theme";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function dateParts(value: string | null | undefined): {
  day: string;
  month: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  if (!match) return { day: "—", month: "" };
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || !day) return { day: "—", month: "" };
  return { day: String(day), month: MONTHS[month] };
}

export default function ProjectCard({
  project,
  assigned = false,
  past = false,
  showType = false,
  onPress,
}: {
  project: ProjectSummary;
  assigned?: boolean;
  past?: boolean;
  showType?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  const eventLabel = project.event_name ?? project.clients?.name ?? "Project";
  const type = project.project_types?.code ?? project.project_types?.name;
  const chips = [
    project.clients?.name,
    project.venues?.name ?? project.venue,
  ].filter((value): value is string => Boolean(value) && value !== eventLabel);
  const { day, month } = dateParts(
    project.load_in_date ?? project.event_start_date,
  );
  const hasExtras = Boolean(
    (showType && type) || assigned || chips.length > 0,
  );

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${project.job_id} ${eventLabel}`}
      style={({ pressed }) => [
        styles.card,
        past && { opacity: 0.75 },
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={styles.dateCol}>
        <Text style={styles.day}>{day}</Text>
        {month ? <Text style={styles.month}>{month}</Text> : null}
      </View>

      <View style={styles.divider} />

      <View style={styles.details}>
        <View style={styles.topRow}>
          <Text style={styles.jobId} numberOfLines={1}>
            {project.job_id}
          </Text>
          <StatusPill status={project.status} />
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {eventLabel}
        </Text>
        {hasExtras ? (
          <View style={styles.chipsRow}>
            {showType && type ? (
              <Pill label={type} tone="muted" />
            ) : null}
            {assigned ? (
              <Pill label="You're on it" tone="positive" />
            ) : null}
            {chips.slice(0, 2).map((chip) => (
              <View key={chip} style={styles.chip}>
                <Text style={styles.chipText} numberOfLines={1}>
                  {chip}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    shadowColor: "#000000",
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 1,
  },
  dateCol: {
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  day: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: "300",
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  month: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  divider: {
    width: 1,
    backgroundColor: colors.line,
    marginVertical: 2,
  },
  details: {
    flex: 1,
    minWidth: 0,
    gap: 4,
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
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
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
