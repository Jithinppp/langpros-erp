import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Card,
  ErrorBanner,
  Field,
  GhostButton,
  LoadingView,
  PageHeader,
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
      <Field
        value={query}
        onChangeText={(value) => {
          setQuery(value);
          setPage(1);
          setLoading(true);
        }}
        placeholder="Search code or serial"
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingView label="Loading numbered units…" />
      ) : !online && rows.length === 0 ? (
        <Card>
          <Text style={textStyles.muted}>
            Connect to the internet to load numbered units.
          </Text>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <Text style={textStyles.muted}>
            {query.trim() ? "No units match that search." : "No numbered units yet."}
          </Text>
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
