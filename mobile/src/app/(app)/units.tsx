import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import Text from "@/components/text";
import {
  UnitsListSkeleton,
  UnitsModelsSkeleton,
} from "@/components/skeletons";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  PageHeader,
  Pill,
  Screen,
  SearchField,
  TableDataRow,
  TableHeadRow,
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

function UnitsScreenContent() {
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

  const loadModels = useCallback(async (isRefresh = false) => {
    if (!online) {
      setLoadingModels(false);
      return;
    }
    setError(null);
    if (!isRefresh) setLoadingModels(true);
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

  const loadUnits = useCallback(async (isRefresh = false) => {
    if (!online) {
      setLoadingUnits(false);
      return;
    }
    setError(null);
    if (!isRefresh) setLoadingUnits(true);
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
  const refresh = useCallback(async () => {
    await Promise.all([
      loadModels(true),
      listing ? loadUnits(true) : Promise.resolve(),
    ]);
  }, [loadModels, loadUnits, listing]);
  useRefreshHandler(refresh);

  const pages = Math.max(1, Math.ceil(total / 100));
  const grandTotal = models.reduce((sum, model) => sum + model.count, 0);

  const openModel = (nextModelId: string) => {
    setLoadingUnits(true);
    setModelId(nextModelId);
    setQuery("");
    setPage(1);
  };

  const showModels = useCallback(() => {
    setModelId(null);
    setQuery("");
    setPage(1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!listing) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        showModels();
        return true;
      });
      return () => sub.remove();
    }, [listing, showModels]),
  );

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
      <PageHeader
        title={title}
        subtitle={subtitle}
        back
        onBack={listing ? showModels : undefined}
      />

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
          <UnitsListSkeleton count={6} />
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
            <View style={styles.tableCard}>
              <TableHeadRow style={styles.tableRow}>
                <Text style={[tableStyles.th, styles.codeCol]}>Code</Text>
                <Text style={[tableStyles.th, styles.modelCol]}>Model</Text>
                <Text style={[tableStyles.th, styles.locationCol]}>
                  Location
                </Text>
              </TableHeadRow>
              {rows.map((item) => {
                const location =
                  item.unit_cases?.locations?.name ??
                  item.locations?.name ??
                  "—";
                return (
                  <TableDataRow key={item.id} style={styles.tableRow}>
                    <Text
                      style={[tableStyles.tdMono, styles.codeCol]}
                      numberOfLines={1}
                    >
                      {item.code}
                    </Text>
                    <Text style={[styles.modelText, styles.modelCol]}>
                      {[item.models?.make, item.models?.name]
                        .filter(Boolean)
                        .join(" ") || "—"}
                    </Text>
                    <View style={styles.locationCol}>
                      <Text style={tableStyles.td}>{location}</Text>
                      {item.unit_cases?.code ? (
                        <Text style={tableStyles.tdSub}>
                          via {item.unit_cases.code}
                        </Text>
                      ) : null}
                    </View>
                  </TableDataRow>
                );
              })}
            </View>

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
        <UnitsModelsSkeleton count={6} />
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
              <View style={styles.unitsCol}>
                <Pill label={model.count.toLocaleString()} tone="muted" />
              </View>
            </TableDataRow>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  tableRow: {
    paddingHorizontal: spacing.sm,
  },
  codeCol: {
    width: 96,
  },
  modelCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.sm,
  },
  locationCol: {
    flex: 1,
    minWidth: 0,
  },
  modelText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  unitsCol: {
    width: 56,
  },
  modelName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});


export default function UnitsScreen() {
  return (
    <FeatureGate feature="units">
      <UnitsScreenContent />
    </FeatureGate>
  );
}
