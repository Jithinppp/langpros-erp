import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "@/components/text";
import { useRouter } from "expo-router";
import AssetFilterSheet from "@/components/AssetFilterSheet";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  PageHeader,
  Screen,
  SearchField,
  SegmentedPills,
  Sheet,
  SkeletonRows,
  StatusPill,
  TableDataRow,
  TableHeadRow,
  tableStyles,
  textStyles,
} from "@/components/ui";
import { groupAssetsByModel } from "@/lib/asset-grouping";
import {
  EMPTY_ASSET_FILTERS,
  type AssetFilters,
} from "@/lib/asset-filters";
import {
  fetchAssetFilterOptions,
  fetchAssets,
  type AssetFilterOptions,
  type AssetListRow,
} from "@/lib/data";
import { useOnline } from "@/lib/network";
import {
  colors,
  monoFont,
  spacing,
  statusTone,
  toneColors,
} from "@/lib/theme";

const KINDS = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
];

const STATUS_ORDER = [
  "available",
  "checked_out",
  "in_repair",
  "retired",
  "missing",
];

function uniqueLocations(rows: AssetListRow[]): string | null {
  const names = new Set(
    rows
      .map((row) => row.locations?.name)
      .filter((name): name is string => Boolean(name)),
  );
  if (names.size === 0) return null;
  if (names.size === 1) return [...names][0];
  return `${names.size} locations`;
}

function statusCounts(rows: AssetListRow[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  }
  return STATUS_ORDER.flatMap((status) => {
    const count = counts.get(status);
    return count ? [[status, count] as [string, number]] : [];
  });
}

export default function AssetsScreen() {
  const router = useRouter();
  const online = useOnline();
  const [filters, setFilters] = useState<AssetFilters>(EMPTY_ASSET_FILTERS);
  const [options, setOptions] = useState<AssetFilterOptions | null>(null);
  const [rows, setRows] = useState<AssetListRow[]>([]);
  const [page, setPage] = useState(1);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [result, nextOptions] = await Promise.all([
        fetchAssets(filters),
        fetchAssetFilterOptions(),
      ]);
      setRows(result.rows);
      setOptions(nextOptions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load assets.");
    } finally {
      setLoading(false);
    }
  }, [filters, online]);

  useEffect(() => {
    if (!online) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void load();
  }, [load, online]);

  useEffect(() => {
    setOpenGroups(new Set());
  }, [filters]);

  const updateFilters = useCallback((patch: Partial<AssetFilters>) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      if ("kind" in patch) next.low = false;
      if ("low" in patch && patch.low) next.kind = "";
      if ("category" in patch && patch.category !== prev.category) {
        next.model = "";
      }
      return next;
    });
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(EMPTY_ASSET_FILTERS);
    setPage(1);
  }, []);

  const toggleGroup = useCallback((modelId: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(modelId)) next.delete(modelId);
      else next.add(modelId);
      return next;
    });
  }, []);

  const groupedItems = useMemo(() => groupAssetsByModel(rows), [rows]);
  const PAGE_SIZE = 50;
  const pages = Math.max(1, Math.ceil(groupedItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visibleItems = groupedItems.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const advancedFilterCount = [
    filters.status,
    filters.low,
    filters.location,
    filters.category,
    filters.model,
  ].filter(Boolean).length;
  const hasFilters = Boolean(
    filters.q.trim() ||
      filters.exact ||
      filters.kind ||
      advancedFilterCount > 0,
  );

  const renderAssetRow = (asset: AssetListRow, nested = false) => {
    const modelName = [asset.models?.make, asset.models?.name]
      .filter(Boolean)
      .join(" ");
    const title =
      asset.name || modelName || asset.asset_tag || "Unnamed asset";
    const tag =
      asset.asset_tag && asset.asset_tag !== title ? asset.asset_tag : null;
    return (
      <TableDataRow
        key={asset.id}
        onPress={() => router.push(`/(app)/assets/${asset.id}` as never)}
      >
        <View style={[styles.colAsset, nested && styles.nestedAssetCol]}>
          <Text style={styles.assetName} numberOfLines={1}>
            {title}
          </Text>
          {tag ? (
            <Text style={styles.assetTag} numberOfLines={1}>
              {tag}
            </Text>
          ) : null}
        </View>
        <Text
          style={[styles.colLocation, styles.locationText]}
          numberOfLines={2}
        >
          {asset.locations?.name ?? "—"}
        </Text>
        <View style={styles.colStatus}>
          <StatusPill status={asset.status} />
        </View>
      </TableDataRow>
    );
  };

  return (
    <>
      <Screen>
        <PageHeader
          title="Assets"
          subtitle={`${rows.length.toLocaleString()} ${rows.length === 1 ? "item" : "items"}${filters.q.trim() ? ` matching “${filters.q.trim()}”` : ""} · read-only`}
        />

        <View style={styles.toolbar}>
          <SearchField
            value={filters.q}
            onChangeText={(q) => updateFilters({ q })}
            placeholder="Search tag, name, serial"
          />
          <SegmentedPills
            value={filters.kind}
            onChange={(kind) => updateFilters({ kind })}
            options={KINDS}
          />
          <View style={styles.filterRow}>
            <Pressable
              onPress={() => setFilterOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open asset filters"
              style={({ pressed }) => [
                styles.filterButton,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons name="options-outline" size={17} color={colors.ink} />
              <Text style={styles.filterButtonText}>Filters</Text>
              {advancedFilterCount > 0 ? (
                <View style={styles.filterCount}>
                  <Text style={styles.filterCountText}>
                    {advancedFilterCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>

            <Pressable
              onPress={() => updateFilters({ exact: !filters.exact })}
              accessibilityRole="switch"
              accessibilityLabel="Exact match"
              accessibilityState={{ checked: filters.exact }}
              style={styles.exactRow}
            >
              <View style={[styles.toggle, filters.exact && styles.toggleOn]}>
                <View style={styles.toggleThumb} />
              </View>
              <Text style={styles.exactText}>Exact match</Text>
            </Pressable>

            {hasFilters ? (
              <Pressable
                onPress={clearFilters}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear filters"
              >
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {error && <ErrorBanner message={error} />}

        {loading ? (
          <SkeletonRows count={6} />
        ) : !online && rows.length === 0 ? (
          <Card>
            <EmptyState
              title="You're offline"
              hint="Connect to the internet to load assets."
            />
          </Card>
        ) : rows.length === 0 ? (
          <Card>
            <EmptyState
              title="No assets found"
              hint={
                hasFilters
                  ? "Try a different search or clear the filters."
                  : "Assets added in inventory will appear here."
              }
              actionLabel={hasFilters ? "Clear filters" : "Refresh"}
              onAction={
                hasFilters
                  ? clearFilters
                  : () => {
                      setLoading(true);
                      void load();
                    }
              }
            />
          </Card>
        ) : (
          <>
            <Sheet>
              <TableHeadRow>
                <Text style={[tableStyles.th, styles.colAsset]}>Asset</Text>
                <Text style={[tableStyles.th, styles.colLocation]}>
                  Location
                </Text>
                <Text style={[tableStyles.th, styles.colStatus]}>Status</Text>
              </TableHeadRow>

              {visibleItems.map((item) => {
                if (item.kind === "single") return renderAssetRow(item.asset);
                const { group } = item;
                const expanded = openGroups.has(group.modelId);
                const counts = statusCounts(group.rows);
                return (
                  <Fragment key={`group:${group.modelId}`}>
                    <TableDataRow onPress={() => toggleGroup(group.modelId)}>
                      <View style={styles.colAsset}>
                        <View style={styles.groupHeader}>
                          <Ionicons
                            name={expanded ? "chevron-down" : "chevron-forward"}
                            size={14}
                            color={colors.muted}
                          />
                          <Text style={styles.assetName} numberOfLines={1}>
                            {group.label}
                          </Text>
                        </View>
                        <Text style={styles.groupMeta} numberOfLines={1}>
                          {[group.make, `${group.rows.length} serialized`]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      </View>
                      <Text
                        style={[styles.colLocation, styles.locationText]}
                        numberOfLines={2}
                      >
                        {uniqueLocations(group.rows) ?? "—"}
                      </Text>
                      <View style={[styles.colStatus, styles.statusSummary]}>
                        {counts.map(([status, count]) => {
                          const pair = toneColors[statusTone(status)];
                          return (
                            <View
                              key={status}
                              style={[
                                styles.summaryPill,
                                { backgroundColor: pair.bg },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.summaryText,
                                  { color: pair.fg },
                                ]}
                              >
                                {count} {status.replace(/_/g, " ")}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </TableDataRow>
                    {expanded &&
                      group.rows.map((row) => renderAssetRow(row, true))}
                  </Fragment>
                );
              })}
            </Sheet>

            {pages > 1 && (
              <View style={styles.pager}>
                <GhostButton
                  label="Previous"
                  disabled={currentPage <= 1}
                  onPress={() => setPage(Math.max(1, currentPage - 1))}
                />
                <Text style={textStyles.small}>
                  Page {currentPage} of {pages}
                </Text>
                <GhostButton
                  label="Next"
                  disabled={currentPage >= pages}
                  onPress={() => setPage(Math.min(pages, currentPage + 1))}
                />
              </View>
            )}
          </>
        )}
      </Screen>

      <AssetFilterSheet
        visible={filterOpen}
        filters={filters}
        options={options}
        onChange={updateFilters}
        onClear={clearFilters}
        onClose={() => setFilterOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: spacing.md },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  filterButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  filterButtonText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.ink,
  },
  filterCount: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  filterCountText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "500",
    color: colors.onPrimary,
  },
  exactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginLeft: "auto",
  },
  toggle: {
    width: 34,
    height: 20,
    borderRadius: 10,
    padding: 2,
    backgroundColor: colors.softHover,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  toggleOn: {
    backgroundColor: colors.primary,
    alignItems: "flex-end",
  },
  toggleThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.card,
  },
  exactText: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.ink,
  },
  clearText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.link,
  },
  colAsset: {
    flex: 1.4,
    minWidth: 0,
  },
  nestedAssetCol: {
    paddingLeft: spacing.md,
  },
  colLocation: {
    flex: 0.8,
    minWidth: 0,
  },
  colStatus: {
    width: 88,
  },
  locationText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  assetName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  assetTag: {
    marginTop: 2,
    fontFamily: monoFont,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    color: colors.brand,
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  groupMeta: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  statusSummary: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  summaryPill: {
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  summaryText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "500",
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});
