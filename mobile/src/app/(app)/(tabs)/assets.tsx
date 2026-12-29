import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "@/components/text";
import { useRouter } from "expo-router";
import AssetFilterSheet from "@/components/AssetFilterSheet";
import { AssetsTableSkeleton } from "@/components/skeletons";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  PageHeader,
  Screen,
  SearchField,
  SegmentedPills,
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
import { colors, spacing } from "@/lib/theme";

const KINDS = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
];

function AssetsScreenContent() {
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
  // Every filter/search change starts a new request. Ignore older responses so
  // a slow previous query can never overwrite the results for what is typed.
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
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
      if (requestRef.current !== requestId) return;
      setRows(result.rows);
      setOptions(nextOptions);
    } catch (err) {
      if (requestRef.current !== requestId) return;
      setError(err instanceof Error ? err.message : "Could not load assets.");
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, [filters, online]);

  useEffect(() => {
    if (!online) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load, online]);

  useEffect(() => {
    setOpenGroups(new Set());
  }, [filters]);
  useRefreshHandler(load);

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

  const renderQty = (value: string | number | null | undefined) => (
    <View style={styles.colQty}>
      <View style={styles.qtyPill}>
        <Text style={styles.qtyText}>{String(value ?? "—")}</Text>
      </View>
    </View>
  );

  const renderAssetRow = (asset: AssetListRow, nested = false) => {
    const title = asset.name || asset.asset_tag || "Unnamed asset";
    const tag =
      asset.asset_tag && asset.asset_tag !== title ? asset.asset_tag : null;
    return (
      <TableDataRow
        key={asset.id}
        onPress={() => router.push(`/(app)/assets/${asset.id}` as never)}
        style={[styles.tableRow, nested && styles.nestedRow]}
      >
        <View style={[styles.colAsset, styles.assetTextInset]}>
          <Text style={[styles.assetName, nested && styles.nestedAssetName]}>
            {title}
          </Text>
          {tag ? <Text style={styles.assetTag}>{tag}</Text> : null}
        </View>
        {renderQty(asset.quantity)}
      </TableDataRow>
    );
  };

  return (
    <>
      <Screen>
        <PageHeader
          title="Assets"
          subtitle={`${rows.length.toLocaleString()} ${rows.length === 1 ? "item" : "items"}${filters.q.trim() ? ` matching “${filters.q.trim()}”` : ""}`}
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
                style={styles.clearButton}
              >
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {error && <ErrorBanner message={error} />}

        {loading ? (
          <AssetsTableSkeleton count={6} />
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
            <View style={styles.tableCard}>
              <TableHeadRow style={[styles.tableRow, styles.headerRow]}>
                <Text
                  style={[
                    tableStyles.th,
                    styles.colAsset,
                    styles.headerInset,
                    styles.tableHeaderText,
                  ]}
                >
                  Asset
                </Text>
                <Text
                  style={[
                    tableStyles.th,
                    styles.colQty,
                    styles.tableHeaderText,
                    styles.qtyHeader,
                  ]}
                >
                  Qty
                </Text>
              </TableHeadRow>
              <View style={styles.rowDivider} />

              {visibleItems.map((item, index) => {
                const divider =
                  index > 0 ? <View style={styles.rowDivider} /> : null;
                if (item.kind === "single") {
                  return (
                    <Fragment key={`single:${item.asset.id}`}>
                      {divider}
                      {renderAssetRow(item.asset)}
                    </Fragment>
                  );
                }
                const { group } = item;
                const expanded = openGroups.has(group.modelId);
                const qty = group.rows.reduce(
                  (sum, row) => sum + (row.quantity ?? 1),
                  0,
                );
                return (
                  <Fragment key={`group:${group.modelId}`}>
                    {divider}
                    <TableDataRow
                      onPress={() => toggleGroup(group.modelId)}
                      style={styles.tableRow}
                    >
                      <View style={styles.colAsset}>
                        <View style={styles.groupHeader}>
                          <View style={styles.chevronWrap}>
                            <Ionicons
                              name={expanded ? "chevron-down" : "chevron-forward"}
                              size={15}
                              color={colors.muted}
                            />
                          </View>
                          <Text style={[styles.assetName, styles.groupLabel]}>
                            {group.label}
                          </Text>
                        </View>
                      </View>
                      {renderQty(qty)}
                    </TableDataRow>
                    {expanded &&
                      group.rows.map((row) => renderAssetRow(row, true))}
                  </Fragment>
                );
              })}
            </View>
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
  tableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  tableRow: {
    minHeight: 64,
    paddingHorizontal: 18,
    paddingVertical: spacing.lg,
  },
  headerRow: {
    minHeight: 0,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  rowDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginHorizontal: 18,
  },
  tableHeaderText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.muted,
  },
  headerInset: {
    paddingLeft: 20,
  },
  qtyHeader: {
    textAlign: "right",
  },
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
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  clearButton: {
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
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.md,
  },
  assetTextInset: {
    paddingLeft: 20,
  },
  colQty: {
    width: 66,
    alignItems: "flex-end",
  },
  qtyPill: {
    minWidth: 50,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.panel,
  },
  qtyText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.ink,
  },
  assetName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  assetTag: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    color: colors.brand,
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  chevronWrap: {
    width: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  groupLabel: {
    flex: 1,
  },
  nestedRow: {
    minHeight: 0,
    paddingTop: 2,
    paddingBottom: spacing.lg,
  },
  nestedAssetName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400",
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});


export default function AssetsScreen() {
  return (
    <FeatureGate feature="assets">
      <AssetsScreenContent />
    </FeatureGate>
  );
}
