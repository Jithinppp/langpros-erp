import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "@/components/text";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  PageHeader,
  Screen,
  SearchField,
  SkeletonRows,
  StatusPill,
  TableDataRow,
  TableHeadRow,
  TableShell,
  tableStyles,
  textStyles,
} from "@/components/ui";
import {
  fetchUnitModels,
  fetchUnits,
  type UnitModelSummary,
  type UnitRow,
} from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

export default function UnitsScreen() {
  const online = useOnline();
  const [models, setModels] = useState<UnitModelSummary[]>([]);
  const [rows, setRows] = useState<UnitRow[]>([]);
  const [total, setTotal] = useState(0);
  const [modelId, setModelId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loadingModels, setLoadingModels] = useState(true);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listing = Boolean(modelId || query.trim());
  const activeModel = modelId
    ? models.find((model) => model.modelId === modelId) ?? null
    : null;

  const loadModels = useCallback(async () => {
    if (!online) {
      setLoadingModels(false);
      return;
    }
    setError(null);
    setLoadingModels(true);
    try {
      setModels(await fetchUnitModels());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load numbered units.",
      );
    } finally {
      setLoadingModels(false);
    }
  }, [online]);

  const loadUnits = useCallback(async () => {
    if (!online) {
      setLoadingUnits(false);
      return;
    }
    setError(null);
    setLoadingUnits(true);
    try {
      const result = await fetchUnits(page, query, modelId ?? undefined);
      setRows(result.rows);
      setTotal(result.total);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load numbered units.",
      );
    } finally {
      setLoadingUnits(false);
    }
  }, [page, query, modelId, online]);

  useEffect(() => {
    void loadModels();
  }, [loadModels]);

  useEffect(() => {
    if (listing) void loadUnits();
  }, [listing, loadUnits]);

  const pages = Math.max(1, Math.ceil(total / 100));
  const grandTotal = models.reduce((sum, model) => sum + model.count, 0);

  const openModel = (nextModelId: string) => {
    setLoadingUnits(true);
    setModelId(nextModelId);
    setQuery("");
    setPage(1);
  };

  const showModels = () => {
    setModelId(null);
    setQuery("");
    setPage(1);
  };

  const title = modelId
    ? (activeModel?.label ?? "Numbered units")
    : query.trim()
      ? "Unit search"
      : "Numbered units";
  const subtitle = modelId
    ? `${total.toLocaleString()} ${total === 1 ? "unit" : "units"}${
        activeModel?.categoryName ? ` · ${activeModel.categoryName}` : ""
      }`
    : query.trim()
      ? `${total.toLocaleString()} ${total === 1 ? "unit" : "units"} matching “${query.trim()}”`
      : loadingModels && models.length === 0
        ? "Loading numbered units…"
        : `${grandTotal.toLocaleString()} ${grandTotal === 1 ? "unit" : "units"} across ${models.length} ${models.length === 1 ? "model" : "models"}`;

  return (
    <Screen>
      <PageHeader title={title} subtitle={subtitle} back />

      {modelId ? (
        <Pressable
          onPress={showModels}
          accessibilityRole="button"
          accessibilityLabel="Back to all models"
          hitSlop={8}
          style={styles.allModels}
        >
          <Ionicons name="chevron-back" size={16} color={colors.link} />
          <Text style={styles.allModelsText}>All models</Text>
        </Pressable>
      ) : null}

      <SearchField
        value={query}
        onChangeText={(value) => {
          setLoadingUnits(Boolean(value.trim() || modelId));
          setQuery(value);
          setPage(1);
        }}
        placeholder="Search code or serial"
      />

      {error && <ErrorBanner message={error} />}

      {listing ? (
        loadingUnits ? (
          <SkeletonRows count={6} />
        ) : !online && rows.length === 0 ? (
          <Card>
            <EmptyState
              title="You're offline"
              hint="Connect to the internet to load numbered units."
            />
          </Card>
        ) : rows.length === 0 ? (
          <Card>
            <EmptyState
              title={
                query.trim()
                  ? "No units match that search"
                  : "No units for this model yet"
              }
              hint={
                query.trim()
                  ? "Try a different code or serial."
                  : "Units added in inventory will appear here."
              }
              actionLabel={query.trim() ? "Clear search" : "Refresh"}
              onAction={
                query.trim()
                  ? () => {
                      setQuery("");
                      setPage(1);
                    }
                  : () => void loadUnits()
              }
            />
          </Card>
        ) : (
          <>
            <TableShell minWidth={800}>
              <TableHeadRow>
                <Text style={[tableStyles.th, { width: 105 }]}>Code</Text>
                <Text style={[tableStyles.th, { width: 160 }]}>Model</Text>
                <Text style={[tableStyles.th, { width: 115 }]}>Serial</Text>
                <Text style={[tableStyles.th, { width: 185 }]}>Location</Text>
                <Text style={[tableStyles.th, { width: 100 }]}>Status</Text>
              </TableHeadRow>
              {rows.map((item) => {
                const location =
                  item.unit_cases?.locations?.name ??
                  item.locations?.name ??
                  "—";
                return (
                  <TableDataRow key={item.id}>
                    <Text
                      style={[tableStyles.tdMono, { width: 105 }]}
                      numberOfLines={1}
                    >
                      {item.code}
                    </Text>
                    <Text
                      style={[tableStyles.td, { width: 160 }]}
                      numberOfLines={2}
                    >
                      {[item.models?.make, item.models?.name]
                        .filter(Boolean)
                        .join(" ") || "—"}
                    </Text>
                    <Text
                      style={[tableStyles.tdMuted, { width: 115 }]}
                      numberOfLines={1}
                    >
                      {item.serial_number ?? "—"}
                    </Text>
                    <View style={{ width: 185 }}>
                      <Text style={tableStyles.td} numberOfLines={1}>
                        {location}
                      </Text>
                      {item.unit_cases?.code ? (
                        <Text style={tableStyles.tdSub} numberOfLines={1}>
                          via {item.unit_cases.code}
                        </Text>
                      ) : null}
                    </View>
                    <View style={{ width: 100 }}>
                      <StatusPill status={item.status} />
                    </View>
                  </TableDataRow>
                );
              })}
            </TableShell>

            {pages > 1 && (
              <View style={styles.pager}>
                <GhostButton
                  label="Previous"
                  disabled={page <= 1}
                  onPress={() => setPage(Math.max(1, page - 1))}
                />
                <Text style={textStyles.small}>
                  Page {page} of {pages}
                </Text>
                <GhostButton
                  label="Next"
                  disabled={page >= pages}
                  onPress={() => setPage(Math.min(pages, page + 1))}
                />
              </View>
            )}
          </>
        )
      ) : loadingModels ? (
        <SkeletonRows count={6} />
      ) : !online && models.length === 0 ? (
        <Card>
          <EmptyState
            title="You're offline"
            hint="Connect to the internet to load numbered units."
          />
        </Card>
      ) : models.length === 0 ? (
        <Card>
          <EmptyState
            title="No numbered units yet"
            hint="Units added in inventory will appear here."
            actionLabel="Refresh"
            onAction={() => void loadModels()}
          />
        </Card>
      ) : (
        <View style={styles.tableCard}>
          <TableHeadRow style={styles.tableRow}>
            <Text style={[tableStyles.th, styles.modelCol]}>Model</Text>
            <Text style={[tableStyles.th, styles.categoryCol]}>Category</Text>
            <Text style={[tableStyles.th, styles.unitsCol]}>Units</Text>
          </TableHeadRow>
          {models.map((model) => (
            <TableDataRow
              key={model.modelId}
              onPress={() => openModel(model.modelId)}
              style={styles.tableRow}
            >
              <Text style={[styles.modelName, styles.modelCol]}>
                {model.label}
              </Text>
              <Text style={[styles.categoryText, styles.categoryCol]}>
                {model.categoryName ?? "No category"}
                {model.categoryCode ? ` · ${model.categoryCode}` : ""}
              </Text>
              <Text style={[styles.unitCount, styles.unitsCol]}>
                {model.count.toLocaleString()}
              </Text>
            </TableDataRow>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  allModels: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 2,
    minHeight: 28,
  },
  allModelsText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.link,
  },
  tableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    padding: spacing.xs,
  },
  tableRow: {
    paddingHorizontal: spacing.sm,
  },
  modelCol: {
    flex: 1.15,
    minWidth: 0,
    paddingRight: spacing.sm,
  },
  categoryCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.sm,
  },
  unitsCol: {
    width: 42,
    textAlign: "right",
  },
  modelName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  categoryText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  unitCount: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});
