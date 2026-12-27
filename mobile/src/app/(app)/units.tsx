import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/text";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  SkeletonRows,
  PageHeader,
  SearchField,
  Screen,
  StatusPill,
  TableDataRow,
  TableHeadRow,
  TableShell,
  tableStyles,
  textStyles,
} from "@/components/ui";
import { fetchUnits, type UnitRow } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { spacing } from "@/lib/theme";

export default function UnitsScreen() {
  const online = useOnline();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<UnitRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const result = await fetchUnits(page, query);
      setRows(result.rows);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load numbered units.");
    } finally {
      setLoading(false);
    }
  }, [page, query, online]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / 100));

  return (
    <Screen>
      <PageHeader
        title="Numbered units"
        subtitle={`${total.toLocaleString()} ${total === 1 ? "unit" : "units"} · page ${page} of ${pages} · read-only`}
        back
      />
      <SearchField
        value={query}
        onChangeText={(value) => {
          setQuery(value);
          setPage(1);
          setLoading(true);
        }}
        placeholder="Search code or serial"
      />
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <SkeletonRows count={6} />
      ) : !online && rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load numbered units."
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="pricetags-outline"
            title={query.trim() ? "No units match that search" : "No numbered units yet"}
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
                    setLoading(true);
                  }
                : () => {
                    setLoading(true);
                    void load();
                  }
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
                item.unit_cases?.locations?.name ?? item.locations?.name ?? "—";
              return (
                <TableDataRow key={item.id}>
                  <Text style={[tableStyles.tdMono, { width: 105 }]} numberOfLines={1}>
                    {item.code}
                  </Text>
                  <Text style={[tableStyles.td, { width: 160 }]} numberOfLines={2}>
                    {[item.models?.make, item.models?.name].filter(Boolean).join(" ") || "—"}
                  </Text>
                  <Text style={[tableStyles.tdMuted, { width: 115 }]} numberOfLines={1}>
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
                onPress={() => {
                  setPage(Math.max(1, page - 1));
                  setLoading(true);
                }}
              />
              <Text style={textStyles.small}>
                Page {page} of {pages}
              </Text>
              <GhostButton
                label="Next"
                disabled={page >= pages}
                onPress={() => {
                  setPage(Math.min(pages, page + 1));
                  setLoading(true);
                }}
              />
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});
