import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { Fragment, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "@/components/text";
import {
  GearRowsSkeleton,
  ProjectDetailSkeleton,
} from "@/components/skeletons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  PageHeader,
  Pill,
  PrimaryButton,
  Screen,
  SegmentedPills,
  StatusPill,
  TableDataRow,
  TableHeadRow,
  tableStyles,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import GearProposalModal from "@/components/GearProposalModal";
import {
  fetchAssignedProjectIds,
  fetchProject,
  fetchProjectExport,
  fetchProjectGear,
  fetchProjectGearRequests,
  type GearRequestRow,
  type ProjectDetail,
  type ProjectGearItem,
} from "@/lib/data";
import { printProjectPdf, shareProjectXls } from "@/lib/project-export-files";
import { formatWhen } from "@/lib/format";
import { isInvLike, isTech, roleLabel } from "@/lib/roles";
import { useOnline } from "@/lib/network";
import { getCachedProject, rememberProject } from "@/lib/project-cache";
import { groupProjectGear } from "@/lib/gear-grouping";
import { colors, monoFont, spacing } from "@/lib/theme";

const FROZEN = ["completed", "cancelled"];

function gearRequestLabel(request: GearRequestRow): string {
  if (request.assets) {
    return (
      [request.assets.asset_tag, request.assets.name]
        .filter(Boolean)
        .join(" · ") || "Asset"
    );
  }
  if (request.serialized_model_id) return "Serialized model";
  if (request.models) {
    const name = [request.models.make, request.models.name]
      .filter(Boolean)
      .join(" ");
    return request.subrent
      ? `${name || "Model"} · sub-rent`
      : name || "Model";
  }
  if (request.unit_cases) {
    return (
      [request.unit_cases.code, request.unit_cases.name]
        .filter(Boolean)
        .join(" · ") || "Flight case"
    );
  }
  if (request.kits) {
    return (
      [request.kits.code, request.kits.name].filter(Boolean).join(" · ") ||
      "Kit"
    );
  }
  return "Gear item";
}

function scanTargetFor(
  item: ProjectGearItem,
): { code: string; name: string } | null {
  const assetTag = item.assets?.asset_tag?.trim();
  if (assetTag) {
    const name =
      item.assets?.name?.trim() ||
      [item.models?.make, item.models?.name].filter(Boolean).join(" ").trim() ||
      assetTag;
    return { code: assetTag, name };
  }
  const caseCode = item.unit_cases?.code?.trim();
  if (caseCode) {
    return {
      code: caseCode,
      name: item.unit_cases?.name?.trim() || "Flight case",
    };
  }
  return null;
}

function DetailLabel({
  icon,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}) {
  return (
    <View style={styles.detailLabelRow}>
      <Ionicons name={icon} size={12} color={colors.muted} />
      <Text style={styles.detailLabel}>{label}</Text>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
  secondary,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  secondary?: string;
}) {
  return (
    <View style={styles.infoBlock}>
      <DetailLabel icon={icon} label={label} />
      <Text style={styles.detailValue}>{value}</Text>
      {secondary ? (
        <Text style={styles.detailSecondary}>{secondary}</Text>
      ) : null}
    </View>
  );
}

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

type DatePart = {
  dateLabel: string;
  timeLabel: string | null;
};

function datePart(value: string | null | undefined): DatePart | null {
  const formatted = formatWhen(value);
  if (!formatted || formatted === "—") return null;
  const [dateText, timeText] = formatted.split(" ");
  let dateLabel = dateText ?? formatted;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateText ?? "");
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]) - 1;
    const year = match[3];
    if (month >= 0 && month < MONTHS.length) {
      dateLabel = `${day} ${MONTHS[month]} ${year}`;
    }
  }

  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeText ?? "");
  const timeLabel = timeMatch
    ? `${Number(timeMatch[1]) % 12 || 12}:${timeMatch[2]} ${Number(timeMatch[1]) >= 12 ? "PM" : "AM"}`
    : null;
  return { dateLabel, timeLabel };
}

function DateRangeCard({
  icon,
  label,
  start,
  end,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  start: DatePart | null;
  end: DatePart | null;
}) {
  if (!start && !end) return null;
  const both = Boolean(start && end);
  const hasTime = Boolean(start?.timeLabel || end?.timeLabel);

  return (
    <View style={styles.scheduleSection}>
      <View style={styles.scheduleLabelRow}>
        <Ionicons name={icon} size={15} color={colors.muted} />
        <Text style={styles.scheduleLabel}>{label}</Text>
      </View>
      <View style={styles.dateRangeCard}>
        {both ? (
          <>
            <View style={styles.dateCaptionRow}>
              <View style={styles.dateSide}>
                <Text style={styles.dateCaption}>From</Text>
              </View>
              <View style={[styles.dateSide, styles.dateSideRight]}>
                <Text style={styles.dateCaption}>To</Text>
              </View>
            </View>
            <View style={styles.dateMainRow}>
              <View style={styles.dateSide}>
                <Text style={styles.dateText} numberOfLines={1}>
                  {start!.dateLabel}
                </Text>
              </View>
              <Ionicons
                name="arrow-forward"
                size={15}
                color={colors.muted}
              />
              <View style={[styles.dateSide, styles.dateSideRight]}>
                <Text style={styles.dateText} numberOfLines={1}>
                  {end!.dateLabel}
                </Text>
              </View>
            </View>
            {hasTime ? (
              <View style={styles.dateCaptionRow}>
                <View style={styles.dateSide}>
                  <Text style={styles.timeText}>
                    {start?.timeLabel ?? ""}
                  </Text>
                </View>
                <View style={[styles.dateSide, styles.dateSideRight]}>
                  <Text style={styles.timeText}>
                    {end?.timeLabel ?? ""}
                  </Text>
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.dateCaption}>{start ? "From" : "To"}</Text>
            <Text style={styles.dateText}>
              {start?.dateLabel ?? end?.dateLabel}
            </Text>
            {hasTime ? (
              <Text style={styles.timeText}>
                {start?.timeLabel ?? end?.timeLabel}
              </Text>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

function ProjectDetailScreenContent() {
  const params = useLocalSearchParams<{ id: string }>();
  const projectId = typeof params.id === "string" ? params.id : "";
  const router = useRouter();
  const { profile, user, isFeatureEnabled } = useAuth();
  const online = useOnline();
  const cached = projectId ? getCachedProject(projectId) : undefined;
  const [project, setProject] = useState<ProjectDetail | null>(
    cached?.project ?? null,
  );
  const [items, setItems] = useState<ProjectGearItem[]>([]);
  const [gearRequests, setGearRequests] = useState<GearRequestRow[]>([]);
  const [proposalModal, setProposalModal] = useState<{
    editing: GearRequestRow | null;
  } | null>(null);
  const [outAssetIds, setOutAssetIds] = useState<Set<string>>(new Set());
  const [backAssetIds, setBackAssetIds] = useState<Set<string>>(new Set());
  const [outCaseIds, setOutCaseIds] = useState<Set<string>>(new Set());
  const [backCaseIds, setBackCaseIds] = useState<Set<string>>(new Set());
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [detailTab, setDetailTab] = useState<"gear" | "propose">("gear");
  const [assigned, setAssigned] = useState(Boolean(cached?.assigned));
  const [loading, setLoading] = useState(!cached?.project);
  const [gearLoading, setGearLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "xls" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!projectId) return;
    if (!online) {
      setLoading(false);
      setGearLoading(false);
      return;
    }
    setError(null);
    try {
      const [detail, gear, assignments, requests] = await Promise.all([
        fetchProject(projectId),
        fetchProjectGear(projectId),
        user ? fetchAssignedProjectIds(user.id) : Promise.resolve(new Set<string>()),
        fetchProjectGearRequests(projectId).catch(() => [] as GearRequestRow[]),
      ]);
      if (detail) rememberProject(detail);
      setProject(detail);
      setItems(gear.items);
      setGearRequests(requests);
      const out = new Set<string>();
      const back = new Set<string>();
      const outCases = new Set<string>();
      const backCases = new Set<string>();
      for (const row of gear.checkouts) {
        if (row.asset_id) {
          if (!row.checked_in_at) out.add(row.asset_id);
          else back.add(row.asset_id);
        }
        const caseId = row.numbered_units?.case_id;
        if (caseId) {
          if (!row.checked_in_at) outCases.add(caseId);
          else backCases.add(caseId);
        }
      }
      for (const id of out) back.delete(id);
      for (const id of outCases) backCases.delete(id);
      setOutAssetIds(out);
      setBackAssetIds(back);
      setOutCaseIds(outCases);
      setBackCaseIds(backCases);
      setAssigned(assignments.has(projectId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this project.");
    } finally {
      setLoading(false);
      setGearLoading(false);
    }
  }, [projectId, user, online]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useRefreshHandler(load);

  const groupedGear = useMemo(() => groupProjectGear(items), [items]);
  const toggleGroup = useCallback((key: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const handleExport = async (format: "pdf" | "xls") => {
    if (!project || exporting) return;
    if (!online) {
      setExportError("Connect to the internet to export this project.");
      return;
    }
    setExporting(format);
    setExportError(null);
    try {
      const data = await fetchProjectExport(project.id);
      if (!data) throw new Error("Project not found.");
      if (format === "pdf") await printProjectPdf(data);
      else await shareProjectXls(data);
      setPrintOpen(false);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not export this project.",
      );
    } finally {
      setExporting(null);
    }
  };

  const role = profile?.role ?? null;
  const frozen = project ? FROZEN.includes(project.status) : false;
  const canProjectScan =
    Boolean(project) &&
    online &&
    !frozen &&
    (isInvLike(role) || (isTech(role) && assigned));
  const canProposeGear = Boolean(
    project &&
      isTech(role) &&
      assigned &&
      online &&
      !frozen &&
      isFeatureEnabled("gear_proposals"),
  );

  if (loading && !project) {
    return (
      <Screen>
        <ProjectDetailSkeleton
          onBack={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(app)/(tabs)/projects" as never)
          }
        />
      </Screen>
    );
  }

  if (!project) {
    return (
      <Screen>
        <PageHeader title="Project" back compact />
        {error && <ErrorBanner message={error} />}
        {!online ? (
          <EmptyState
            title="You're offline"
            hint="Connect to the internet to load this project."
          />
        ) : (
          <EmptyState
            title="Project not found"
            hint="It may have been deleted."
            actionLabel="Back to projects"
            onAction={() => router.replace("/(app)/(tabs)/projects" as never)}
          />
        )}
      </Screen>
    );
  }

  const outCount = items.filter(
    (item) => item.asset_id && outAssetIds.has(item.asset_id),
  ).length;
  const totalEquipment = items.reduce(
    (sum, item) => sum + (item.quantity ?? 1),
    0,
  );
  const eventStart = datePart(project.event_start_date);
  const eventEnd = datePart(project.event_end_date);
  const loadStart = datePart(project.load_in_date);
  const loadEnd = datePart(project.load_out_date);
  const hasSchedule = Boolean(loadStart || loadEnd || eventStart || eventEnd);
  const venueLine = [
    project.venues?.name ?? project.venue,
    project.hall_name,
  ]
    .filter(Boolean)
    .join(" · ");
  const addressLine = [project.address, project.city]
    .filter(Boolean)
    .join(", ");
  const projectType =
    project.project_types?.code ?? project.project_types?.name ?? null;
  const hasLocation = Boolean(venueLine || addressLine);
  const rawMapUrl = project.gmap_url?.trim() || project.venues?.gmap_url?.trim() || null;
  const mapUrl = rawMapUrl && /^https?:\/\//i.test(rawMapUrl) ? rawMapUrl : null;
  const hasOverview = Boolean(
    project.clients?.name ||
      projectType ||
      hasSchedule ||
      project.pm_name ||
      project.crew_names.length > 0 ||
      hasLocation ||
      mapUrl ||
      project.notes,
  );
  const openMap = () => {
    if (!mapUrl) return;
    void Linking.openURL(mapUrl).catch(() => {
      setError("Could not open the map link.");
    });
  };

  const scanStateFor = (item: ProjectGearItem) => {
    const out = Boolean(
      (item.asset_id && outAssetIds.has(item.asset_id)) ||
        (item.case_id && outCaseIds.has(item.case_id)),
    );
    const back =
      !out &&
      Boolean(
        (item.asset_id && backAssetIds.has(item.asset_id)) ||
          (item.case_id && backCaseIds.has(item.case_id)),
      );
    return { out, back };
  };

  const renderGearQty = (value: number) => (
    <View style={styles.gearColQty}>
      <View style={styles.gearQtyPill}>
        <Text style={styles.gearQtyText}>{value}</Text>
      </View>
    </View>
  );

  const renderGearRow = (item: ProjectGearItem, nested = false) => {
    const { out, back } = scanStateFor(item);
    const asset = item.assets;
    const unitCase = item.unit_cases;
    const modelSource = item.models ?? asset?.models;
    const model = modelSource
      ? [modelSource.make, modelSource.name].filter(Boolean).join(" ") ||
        null
      : null;

    let title = "Gear item";
    let tag: string | null = null;
    let note: string | null = null;

    if (asset) {
      const assetTag = asset.asset_tag?.trim() || null;
      const assetName = asset.name?.trim() || null;
      title = assetName || assetTag || model || "Asset";
      tag = assetTag && assetTag !== title ? assetTag : null;
      if (item.subrent) {
        note = ["Sub-rent", item.suppliers?.name].filter(Boolean).join(" · ");
      }
    } else if (unitCase) {
      const caseCode = unitCase.code?.trim() || null;
      const caseName = unitCase.name?.trim() || null;
      title = caseName || caseCode || "Flight case";
      tag = caseCode && caseCode !== title ? caseCode : null;
    } else if (item.kits) {
      title = `Kit ${item.kits.name}`;
    } else if (model) {
      title = model;
      if (item.subrent) {
        note = ["Sub-rent", item.suppliers?.name].filter(Boolean).join(" · ");
      }
    }

    const statusLabel = out ? "Out" : back ? "Returned" : null;
    const hasSecondary = Boolean(tag || note || statusLabel);
    const scanTarget = canProjectScan && !back ? scanTargetFor(item) : null;
    const rowStyle = [styles.gearTableRow, nested && styles.gearNestedRow];
    const content = (
      <>
        <View style={[styles.gearCol, styles.gearTextInset]}>
          <Text
            style={[styles.gearName, nested && styles.gearNestedName]}
            numberOfLines={2}
          >
            {title}
          </Text>
          {hasSecondary ? (
            <Text style={styles.gearSub} numberOfLines={1}>
              {tag ? <Text style={styles.gearTag}>{tag}</Text> : null}
              {tag && (note || statusLabel) ? " · " : null}
              {note ? <Text style={styles.gearNote}>{note}</Text> : null}
              {note && statusLabel ? " · " : null}
              {statusLabel ? (
                <Text
                  style={out ? styles.gearStatusOut : styles.gearStatusReturned}
                >
                  {statusLabel}
                </Text>
              ) : null}
            </Text>
          ) : null}
        </View>
        {renderGearQty(item.quantity ?? 1)}
      </>
    );

    if (!scanTarget) {
      return (
        <TableDataRow key={item.id} style={rowStyle}>
          {content}
        </TableDataRow>
      );
    }
    const target = scanTarget;
    return (
      <TableDataRow
        key={item.id}
        onPress={() =>
          router.push(
            `/(app)/projects/${project.id}/scan?expectedCode=${encodeURIComponent(target.code)}&expectedName=${encodeURIComponent(target.name)}` as never,
          )
        }
        style={rowStyle}
      >
        {content}
      </TableDataRow>
    );
  };

  return (
    <>
    <Screen>
      <View style={styles.headerBlock}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(app)/(tabs)/projects" as never)
            }
            style={styles.backButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
          <Text style={styles.jobId} numberOfLines={1}>
            {project.job_id}
          </Text>
        </View>
        <Text style={styles.pageTitle}>
          {project.event_name ?? project.clients?.name ?? "Project"}
        </Text>
        <View style={styles.statusRow}>
          <StatusPill status={project.status} />
          {assigned && role === "TECH" ? (
            <Pill label="You're on this project" tone="positive" />
          ) : null}
        </View>
      </View>

      {error && <ErrorBanner message={error} />}

      {hasOverview && (
        <Card style={styles.overviewCard}>
          {(project.clients?.name || projectType) && (
            <View style={styles.topMetaRow}>
              {project.clients?.name ? (
                <View style={styles.clientText}>
                  <DetailLabel icon="person-outline" label="Client" />
                  <Text style={styles.detailValue}>
                    {project.clients.name}
                  </Text>
                </View>
              ) : (
                <View style={styles.clientText} />
              )}
              {projectType ? <Pill label={projectType} tone="muted" /> : null}
            </View>
          )}

          {hasSchedule && (
            <View style={styles.infoGroup}>
              <DateRangeCard
                icon="calendar-outline"
                label="Event"
                start={eventStart}
                end={eventEnd}
              />
              <DateRangeCard
                icon="time-outline"
                label="Load window"
                start={loadStart}
                end={loadEnd}
              />
            </View>
          )}

          <DetailRow
            icon="person-circle-outline"
            label="PM in charge"
            value={project.pm_name || "—"}
          />
          <DetailRow
            icon="people-outline"
            label="Crew"
            value={
              project.crew_names.length > 0
                ? project.crew_names.join(", ")
                : "No crew assigned"
            }
          />

          {hasLocation ? (
            <DetailRow
              icon="location-outline"
              label="Location"
              value={venueLine || addressLine}
              secondary={venueLine ? addressLine || undefined : undefined}
            />
          ) : null}

          {mapUrl ? (
            <Pressable
              onPress={openMap}
              accessibilityRole="link"
              accessibilityLabel="Open project location in Google Maps"
              style={({ pressed }) => [
                styles.mapButton,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Ionicons name="map-outline" size={17} color={colors.brand} />
              <Text style={styles.mapButtonText}>Open in Google Maps</Text>
            </Pressable>
          ) : null}

          {project.notes ? (
            <View style={styles.notesBox}>
              <DetailLabel icon="document-text-outline" label="Notes" />
              <Text style={styles.notesText}>{project.notes}</Text>
            </View>
          ) : null}
        </Card>
      )}

      <View style={styles.actionsBlock}>
        <View style={styles.actionRow}>
          {canProjectScan && (
            <PrimaryButton
              label="Scan gear"
              icon="scan-outline"
              style={styles.actionButton}
              onPress={() =>
                router.push(`/(app)/projects/${project.id}/scan` as never)
              }
            />
          )}
          <GhostButton
            label="Print"
            icon="print-outline"
            style={styles.actionButton}
            onPress={() => {
              setExportError(null);
              setPrintOpen(true);
            }}
          />
        </View>
        {(frozen || !canProjectScan) && (
          <Text style={styles.hint}>
            {frozen
              ? "Completed or cancelled — scanning is closed."
              : isTech(role)
                ? "Assigned crew can scan gear on this project."
                : `Signed in as ${roleLabel(role)}. Use the Scan tab for gear lookup.`}
          </Text>
        )}
      </View>

      {isTech(role) && assigned ? (
        <SegmentedPills
          value={detailTab}
          onChange={setDetailTab}
          options={[
            { value: "gear", label: "Gear list" },
            { value: "propose", label: "Propose gear" },
          ]}
        />
      ) : null}

      {isTech(role) && assigned && detailTab === "propose" ? (
        <View style={{ gap: spacing.lg }}>
          {canProposeGear ? (
            <PrimaryButton
              label="Propose gear"
              icon="add-circle-outline"
              onPress={() => setProposalModal({ editing: null })}
            />
          ) : (
            <Text style={styles.hint}>
              Gear proposals are turned off for technicians.
            </Text>
          )}
          {gearRequests.length === 0 ? (
            <Card>
              <EmptyState
                title="No gear requests yet"
                hint={
                  canProposeGear
                    ? "Use Propose gear to request items for this project."
                    : "Your administrator can enable gear proposals for technicians."
                }
              />
            </Card>
          ) : null}
      {isTech(role) && gearRequests.length > 0 ? (
        <View>
          <View style={styles.gearHeader}>
            <Text style={styles.sectionTitle}>Gear requests</Text>
            <Text style={styles.gearCount}>{gearRequests.length}</Text>
          </View>
          <View style={styles.gearTableCard}>
            {gearRequests.map((request, index) => {
              const statusTone =
                request.status === "approved"
                  ? "positive"
                  : request.status === "rejected"
                    ? "negative"
                    : request.status === "pending"
                      ? "info"
                      : "muted";
              const row = (
                <View style={styles.requestRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.requestTitle} numberOfLines={2}>
                      {gearRequestLabel(request)}
                      {request.quantity > 1 ? ` × ${request.quantity}` : ""}
                    </Text>
                    {request.notes ? (
                      <Text style={styles.requestMeta} numberOfLines={1}>
                        {request.notes}
                      </Text>
                    ) : null}
                    {request.review_note ? (
                      <Text style={styles.requestMeta} numberOfLines={2}>
                        {request.review_note}
                      </Text>
                    ) : null}
                  </View>
                  <Pill
                    label={request.status}
                    tone={statusTone}
                  />
                </View>
              );
              const editable =
                request.status === "pending" && canProposeGear;
              return (
                <View key={request.id}>
                  {index > 0 ? <View style={styles.gearRowDivider} /> : null}
                  {editable ? (
                    <Pressable
                      onPress={() => setProposalModal({ editing: request })}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit request for ${gearRequestLabel(request)}`}
                      style={({ pressed }) =>
                        pressed ? { backgroundColor: colors.soft } : null
                      }
                    >
                      {row}
                    </Pressable>
                  ) : (
                    row
                  )}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

        </View>
      ) : (
      <View>
        <View style={styles.gearHeader}>
          <Text style={styles.sectionTitle}>Gear list</Text>
          <Text style={styles.gearCount}>
            {gearLoading && items.length === 0
              ? "Loading…"
              : `${totalEquipment} ${totalEquipment === 1 ? "item" : "items"}${
                  outCount > 0 ? ` · ${outCount} out` : ""
                }`}
          </Text>
        </View>
        {gearLoading && items.length === 0 ? (
          <GearRowsSkeleton count={2} />
        ) : !online && items.length === 0 ? (
          <Card>
            <EmptyState
              title="You're offline"
              hint="Connect to the internet to load this gear list."
            />
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              title="No gear planned yet"
              hint="Gear added to this project will appear here."
            />
          </Card>
        ) : (
          <View style={styles.gearTableCard}>
            <TableHeadRow style={[styles.gearTableRow, styles.gearHeaderRow]}>
              <Text
                style={[
                  tableStyles.th,
                  styles.gearCol,
                  styles.gearHeaderInset,
                ]}
              >
                Gear
              </Text>
              <Text
                style={[
                  tableStyles.th,
                  styles.gearColQty,
                  styles.gearQtyHeader,
                ]}
              >
                Qty
              </Text>
            </TableHeadRow>
            <View style={styles.gearRowDivider} />

            {groupedGear.map((entry, index) => {
              const divider =
                index > 0 ? <View style={styles.gearRowDivider} /> : null;

              if (entry.kind === "single") {
                return (
                  <Fragment key={`item:${entry.item.id}`}>
                    {divider}
                    {renderGearRow(entry.item)}
                  </Fragment>
                );
              }

              const { group } = entry;
              const expanded = openGroups.has(group.key);
              const qty = group.rows.reduce(
                (sum, item) => sum + (item.quantity ?? 1),
                0,
              );
              const outCount = group.rows.filter(
                (item) => scanStateFor(item).out,
              ).length;
              return (
                <Fragment key={`group:${group.key}`}>
                  {divider}
                  <TableDataRow
                    onPress={() => toggleGroup(group.key)}
                    style={styles.gearTableRow}
                  >
                    <View style={styles.gearCol}>
                      <View style={styles.gearGroupHeader}>
                        <View style={styles.gearChevronWrap}>
                          <Ionicons
                            name={
                              expanded ? "chevron-down" : "chevron-forward"
                            }
                            size={15}
                            color={colors.muted}
                          />
                        </View>
                        <Text
                          style={[styles.gearName, styles.gearGroupLabel]}
                          numberOfLines={2}
                        >
                          {group.label}
                        </Text>
                        {outCount > 0 ? (
                          <View style={styles.gearGroupOut}>
                            <Pill label={`${outCount} out`} tone="negative" />
                          </View>
                        ) : null}
                      </View>
                      {group.kind === "kit" ? (
                        <Text style={styles.gearKitMeta} numberOfLines={1}>
                          Kit
                          {group.code ? (
                            <>
                              {" · "}
                              <Text style={styles.gearKitCode}>
                                {group.code}
                              </Text>
                            </>
                          ) : null}
                        </Text>
                      ) : null}
                    </View>
                    {renderGearQty(qty)}
                  </TableDataRow>
                  {expanded
                    ? group.rows.map((item) => renderGearRow(item, true))
                    : null}
                </Fragment>
              );
            })}
          </View>
        )}
      </View>
      )}
    </Screen>
    {proposalModal ? (
      <GearProposalModal
        projectId={project.id}
        editing={proposalModal.editing}
        requests={gearRequests}
        existingAssetIds={
          items
            .map((item) => item.asset_id)
            .filter((id): id is string => Boolean(id))
        }
        onClose={() => setProposalModal(null)}
        onSaved={async () => {
          await load();
        }}
      />
    ) : null}
    <Modal
      visible={printOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!exporting) setPrintOpen(false);
      }}
    >
      <View style={styles.modalBackdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!exporting) setPrintOpen(false);
          }}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View style={styles.modalCard} accessibilityViewIsModal>
          <View style={styles.modalIcon}>
            <Ionicons name="print-outline" size={22} color={colors.brand} />
          </View>
          <View>
            <Text style={styles.modalTitle}>Print project</Text>
            <Text style={styles.modalSubtitle}>{project.job_id}</Text>
          </View>
          {exportError ? (
            <Text style={styles.modalError}>{exportError}</Text>
          ) : null}
          <View style={styles.modalOptions}>
            <Pressable
              onPress={() => void handleExport("pdf")}
              disabled={exporting !== null || !online}
              accessibilityRole="button"
              accessibilityLabel="Print PDF"
              style={({ pressed }) => [
                styles.optionButton,
                pressed && { backgroundColor: colors.soft },
                (exporting !== null || !online) && { opacity: 0.55 },
              ]}
            >
              <View style={styles.optionIcon}>
                <Ionicons
                  name="document-text-outline"
                  size={20}
                  color={colors.ink}
                />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>
                  {exporting === "pdf" ? "Preparing PDF…" : "PDF"}
                </Text>
                <Text style={styles.optionHint}>Open the print dialog</Text>
              </View>
              {exporting === "pdf" ? (
                <ActivityIndicator size="small" color={colors.brand} />
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => void handleExport("xls")}
              disabled={exporting !== null || !online}
              accessibilityRole="button"
              accessibilityLabel="Export XLS"
              style={({ pressed }) => [
                styles.optionButton,
                pressed && { backgroundColor: colors.soft },
                (exporting !== null || !online) && { opacity: 0.55 },
              ]}
            >
              <View style={styles.optionIcon}>
                <Ionicons name="grid-outline" size={20} color={colors.ink} />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>
                  {exporting === "xls" ? "Preparing XLS…" : "XLS"}
                </Text>
                <Text style={styles.optionHint}>
                  Export and share the spreadsheet
                </Text>
              </View>
              {exporting === "xls" ? (
                <ActivityIndicator size="small" color={colors.brand} />
              ) : null}
            </Pressable>
          </View>
          {!online ? (
            <Text style={styles.modalError}>
              Connect to the internet to export this project.
            </Text>
          ) : null}
          <GhostButton
            label="Cancel"
            disabled={exporting !== null}
            onPress={() => setPrintOpen(false)}
          />
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    gap: spacing.sm,
  },
  topRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: -8,
    alignItems: "center",
    justifyContent: "center",
  },
  jobId: {
    fontFamily: monoFont,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.brand,
  },
  pageTitle: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 17, 19, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.xl,
    gap: spacing.md,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  modalIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brandSoft,
  },
  modalTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "500",
    color: colors.ink,
  },
  modalSubtitle: {
    marginTop: 2,
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.muted,
  },
  modalError: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.negative,
  },
  modalOptions: {
    gap: spacing.sm,
  },
  optionButton: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.soft,
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
  },
  optionText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  optionTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  optionHint: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  overviewCard: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  mapButton: {
    alignSelf: "flex-start",
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.brandSoft,
  },
  mapButtonText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.brand,
  },
  topMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  clientText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  infoGroup: {
    gap: spacing.lg,
  },
  scheduleSection: {
    gap: 6,
  },
  scheduleLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  scheduleLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.muted,
  },
  dateRangeCard: {
    backgroundColor: colors.soft,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: 3,
  },
  dateCaptionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  dateSide: {
    flex: 1,
    minWidth: 0,
  },
  dateSideRight: {
    alignItems: "flex-end",
  },
  dateCaption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    color: colors.muted,
  },
  dateMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  dateText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  timeText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
    color: colors.ink,
  },
  infoBlock: {
    gap: 2,
  },
  detailLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  detailLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.muted,
  },
  detailValue: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  detailSecondary: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  notesBox: {
    gap: 6,
    backgroundColor: colors.soft,
    borderRadius: 16,
    padding: spacing.md,
  },
  notesText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
  },
  actionsBlock: {
    gap: spacing.sm,
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  hint: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
  },
  gearHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  gearCount: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  gearTableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  gearTableRow: {
    minHeight: 64,
    paddingHorizontal: 18,
    paddingVertical: spacing.lg,
  },
  gearHeaderRow: {
    minHeight: 0,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  gearRowDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginHorizontal: 18,
  },
  requestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  requestTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  requestMeta: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  gearHeaderInset: {
    paddingLeft: 20,
  },
  gearQtyHeader: {
    textAlign: "right",
  },
  gearCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.md,
  },
  gearTextInset: {
    paddingLeft: 20,
  },
  gearColQty: {
    width: 66,
    alignItems: "flex-end",
  },
  gearQtyPill: {
    minWidth: 50,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.panel,
  },
  gearQtyText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.ink,
  },
  gearName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  gearNestedName: {
    fontWeight: "400",
  },
  gearSub: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  gearTag: {
    color: colors.brand,
  },
  gearNote: {
    color: colors.warning,
    fontWeight: "500",
  },
  gearStatusOut: {
    color: colors.info,
    fontWeight: "500",
  },
  gearStatusReturned: {
    color: colors.positive,
    fontWeight: "500",
  },
  gearGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  gearChevronWrap: {
    width: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  gearGroupLabel: {
    flexShrink: 1,
  },
  gearGroupOut: {
    marginLeft: spacing.xs,
  },
  gearKitMeta: {
    marginLeft: 20,
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  gearKitCode: {
    fontFamily: monoFont,
    fontWeight: "500",
    color: colors.brand,
  },
  gearNestedRow: {
    minHeight: 0,
    paddingTop: 2,
    paddingBottom: spacing.lg,
  },
});


export default function ProjectDetailScreen() {
  return (
    <FeatureGate feature="projects">
      <ProjectDetailScreenContent />
    </FeatureGate>
  );
}
