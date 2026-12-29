import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "@/components/text";
import { useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  Screen,
  StatusPill,
} from "@/components/ui";
import { fetchCalendarProjects, type CalendarProject } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { companyDay, formatWhen } from "@/lib/format";
import {
  MONTH_NAMES,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  coversDay,
  dateFromKey,
  dateKey,
  monthGrid,
} from "@/lib/calendar";
import { colors, monoFont, spacing, statusTone, toneColors } from "@/lib/theme";

function projectColor(project: CalendarProject): string {
  return project.color || toneColors[statusTone(project.status)].fg;
}

function parseToday(): { year: number; month: number } {
  const [year, month] = companyDay().split("-").map(Number);
  return { year, month: month - 1 };
}

function dayHeading(key: string): string {
  const date = dateFromKey(key);
  const weekday = WEEKDAY_LONG[(date.getDay() + 6) % 7];
  return `${weekday}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

function CalendarSkeleton() {
  return (
    <View style={styles.skeletonWrap} accessibilityLabel="Loading calendar">
      <View style={styles.monthNav}>
        <View style={styles.skeletonPill} />
        <View style={styles.skeletonPill} />
      </View>
      <View style={styles.calendarCard}>
        <View style={styles.weekdayRow}>
          {WEEKDAY_SHORT.map((label) => (
            <View key={label} style={styles.weekdayCell}>
              <View style={styles.skeletonWeekday} />
            </View>
          ))}
        </View>
        {Array.from({ length: 5 }).map((_, weekIndex) => (
          <View key={weekIndex} style={styles.weekRow}>
            {Array.from({ length: 7 }).map((_, dayIndex) => (
              <View
                key={dayIndex}
                style={[
                  styles.dayCell,
                  dayIndex > 0 && styles.dayCellBorderLeft,
                ]}
              >
                <View style={styles.skeletonDayNumber} />
                <View style={styles.skeletonBar} />
                <View style={[styles.skeletonBar, { width: "70%" }]} />
              </View>
            ))}
          </View>
        ))}
      </View>
      <View style={styles.dayHeader}>
        <View style={styles.skeletonTitle} />
        <View style={styles.skeletonCount} />
      </View>
      <View style={styles.projectsCard}>
        {Array.from({ length: 2 }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.skeletonProjectRow,
              index > 0 && styles.projectRowBorder,
            ]}
          >
            <View style={styles.skeletonDot} />
            <View style={styles.skeletonProjectLines}>
              <View style={[styles.skeletonLine, { width: "35%" }]} />
              <View style={styles.skeletonLine} />
              <View style={[styles.skeletonLine, { width: "65%" }]} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function CalendarScreenContent() {
  const online = useOnline();
  const router = useRouter();
  const today = companyDay();
  const [cursor, setCursor] = useState(parseToday);
  const [selectedDate, setSelectedDate] = useState<string | null>(today);
  const [projects, setProjects] = useState<CalendarProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      setProjects(await fetchCalendarProjects());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the calendar.");
    } finally {
      setLoading(false);
    }
  }, [online]);

  useEffect(() => {
    void load();
  }, [load]);
  useRefreshHandler(load);

  const weeks = useMemo(
    () => monthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );
  const selectedProjects = useMemo(() => {
    if (!selectedDate) return [];
    const day = dateFromKey(selectedDate);
    return projects.filter((project) =>
      coversDay(project.load_in_date, project.load_out_date, day),
    );
  }, [projects, selectedDate]);

  const changeMonth = (offset: number) => {
    const next = new Date(cursor.year, cursor.month + offset, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    const todayParts = parseToday();
    if (next.getFullYear() === todayParts.year && next.getMonth() === todayParts.month) {
      setSelectedDate(today);
    } else {
      setSelectedDate(null);
    }
  };

  const prev = new Date(cursor.year, cursor.month - 1, 1);
  const next = new Date(cursor.year, cursor.month + 1, 1);

  return (
    <Screen>
      <PageHeader
        title={`Calendar · ${MONTH_NAMES[cursor.month]} ${cursor.year}`}
        subtitle="Every project window, crew and PM."
        back
      />
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <CalendarSkeleton />
      ) : !online && projects.length === 0 ? (
        <Card>
          <EmptyState
            title="You're offline"
            hint="Connect to the internet to load the calendar."
          />
        </Card>
      ) : (
        <>
          <View style={styles.monthNav}>
            <Pressable
              onPress={() => changeMonth(-1)}
              accessibilityRole="button"
              accessibilityLabel={`Previous month: ${MONTH_NAMES[prev.getMonth()]}`}
              style={({ pressed }) => [styles.monthButton, pressed && { opacity: 0.75 }]}
            >
              <Ionicons name="chevron-back" size={16} color={colors.ink} />
              <Text style={styles.monthButtonText}>{MONTH_NAMES[prev.getMonth()]}</Text>
            </Pressable>
            <Pressable
              onPress={() => changeMonth(1)}
              accessibilityRole="button"
              accessibilityLabel={`Next month: ${MONTH_NAMES[next.getMonth()]}`}
              style={({ pressed }) => [styles.monthButton, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.monthButtonText}>{MONTH_NAMES[next.getMonth()]}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.ink} />
            </Pressable>
          </View>

          <View style={styles.calendarCard}>
            <View style={styles.weekdayRow}>
              {WEEKDAY_SHORT.map((label) => (
                <View key={label} style={styles.weekdayCell}>
                  <Text style={styles.weekdayText}>{label}</Text>
                </View>
              ))}
            </View>
            {weeks.map((week, weekIndex) => (
              <View key={weekIndex} style={styles.weekRow}>
                {week.map((day, dayIndex) => {
                  if (!day) {
                    return (
                      <View
                        key={`pad-${weekIndex}-${dayIndex}`}
                        style={[styles.dayCell, dayIndex > 0 && styles.dayCellBorderLeft]}
                      />
                    );
                  }
                  const key = dateKey(day);
                  const dayProjects = projects.filter((project) =>
                    coversDay(project.load_in_date, project.load_out_date, day),
                  );
                  const selected = key === selectedDate;
                  const isToday = key === today;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setSelectedDate(key)}
                      accessibilityRole="button"
                      accessibilityLabel={`${day.getDate()} ${MONTH_NAMES[day.getMonth()]}, ${dayProjects.length} projects`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.dayCell,
                        dayIndex > 0 && styles.dayCellBorderLeft,
                        selected && styles.dayCellSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNumber,
                          isToday && styles.dayNumberToday,
                          selected && styles.dayNumberSelected,
                        ]}
                      >
                        {day.getDate()}
                      </Text>
                      <View style={styles.dayBars}>
                        {dayProjects.slice(0, 3).map((project) => (
                          <View
                            key={project.id}
                            style={[
                              styles.dayBar,
                              { backgroundColor: projectColor(project) },
                            ]}
                          />
                        ))}
                        {dayProjects.length > 3 ? (
                          <Text style={styles.moreText}>+{dayProjects.length - 3}</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          <View>
            <View style={styles.dayHeader}>
              <Text style={styles.sectionTitle}>
                {selectedDate ? dayHeading(selectedDate) : "Select a day"}
              </Text>
              {selectedDate ? (
                <Text style={styles.dayCount}>
                  {selectedProjects.length} {selectedProjects.length === 1 ? "project" : "projects"}
                </Text>
              ) : null}
            </View>

            {!selectedDate ? (
              <View style={styles.emptyDay}>
                <Text style={styles.emptyText}>Tap a day to see its projects.</Text>
              </View>
            ) : selectedProjects.length === 0 ? (
              <View style={styles.emptyDay}>
                <Text style={styles.emptyText}>No projects on this day.</Text>
              </View>
            ) : (
              <View style={styles.projectsCard}>
                {selectedProjects.map((project, index) => {
                  const showRange =
                    project.event_start_date || project.event_end_date
                      ? `${formatWhen(project.event_start_date)} → ${formatWhen(project.event_end_date)}`
                      : null;
                  const venue = [project.venues?.name, project.hall_name]
                    .filter(Boolean)
                    .join(" · ");
                  const crew = project.crew_names.join(", ");
                  return (
                    <Pressable
                      key={project.id}
                      onPress={() =>
                        router.push(`/(app)/projects/${project.id}` as never)
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Open project ${project.job_id}`}
                      style={({ pressed }) => [
                        styles.projectRow,
                        index > 0 && styles.projectRowBorder,
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <View
                        style={[
                          styles.projectDot,
                          { backgroundColor: projectColor(project) },
                        ]}
                      />
                      <View style={styles.projectContent}>
                        <View style={styles.projectTopRow}>
                          <Text style={styles.projectJob} numberOfLines={1}>
                            {project.job_id}
                          </Text>
                          <StatusPill status={project.status} />
                        </View>
                        <Text style={styles.projectTitle} numberOfLines={2}>
                          {[project.clients?.name, project.event_name]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </Text>
                        {project.load_in_date || project.load_out_date ? (
                          <Text style={styles.projectMeta}>
                            Load in/out: {formatWhen(project.load_in_date)} →{" "}
                            {formatWhen(project.load_out_date)}
                          </Text>
                        ) : null}
                        {showRange ? (
                          <Text style={styles.projectMeta}>Show: {showRange}</Text>
                        ) : null}
                        {venue ? (
                          <Text style={styles.projectMeta}>Venue: {venue}</Text>
                        ) : null}
                        {project.pm_name || crew ? (
                          <Text style={styles.projectMeta}>
                            {[
                              project.pm_name ? `PM ${project.pm_name}` : null,
                              crew ? `Crew ${crew}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                        ) : null}
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.muted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  monthButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  monthButtonText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.ink,
  },
  calendarCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  weekdayRow: {
    flexDirection: "row",
    backgroundColor: colors.soft,
  },
  weekdayCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  weekdayText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    color: colors.muted,
  },
  weekRow: {
    flexDirection: "row",
  },
  dayCell: {
    flex: 1,
    height: 62,
    padding: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  dayCellBorderLeft: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.line,
  },
  dayCellSelected: {
    backgroundColor: colors.brandSoft,
  },
  dayNumber: {
    textAlign: "right",
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
    fontVariant: ["tabular-nums"],
  },
  dayNumberToday: {
    fontWeight: "500",
    color: colors.brand,
  },
  dayNumberSelected: {
    fontWeight: "500",
    color: colors.ink,
  },
  dayBars: {
    marginTop: 3,
    gap: 2,
  },
  dayBar: {
    height: 4,
    borderRadius: 2,
    width: "100%",
  },
  moreText: {
    fontSize: 9,
    lineHeight: 11,
    color: colors.muted,
    textAlign: "right",
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  dayCount: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  emptyDay: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  projectsCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  projectRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  projectRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  projectDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 2,
  },
  projectContent: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  projectTopRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  projectJob: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.brand,
    fontFamily: monoFont,
  },
  projectTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  projectMeta: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  skeletonWrap: {
    gap: spacing.lg,
  },
  skeletonPill: {
    width: 92,
    height: 40,
    borderRadius: 999,
    backgroundColor: colors.softHover,
  },
  skeletonWeekday: {
    width: 22,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.softHover,
  },
  skeletonDayNumber: {
    alignSelf: "flex-end",
    width: 16,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.softHover,
  },
  skeletonBar: {
    marginTop: 5,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.soft,
  },
  skeletonTitle: {
    width: "55%",
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.softHover,
  },
  skeletonCount: {
    width: 60,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.softHover,
  },
  skeletonProjectRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  skeletonDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
    backgroundColor: colors.softHover,
  },
  skeletonProjectLines: {
    flex: 1,
    gap: 6,
  },
  skeletonLine: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.softHover,
  },
});


export default function CalendarScreen() {
  return (
    <FeatureGate feature="calendar">
      <CalendarScreenContent />
    </FeatureGate>
  );
}
