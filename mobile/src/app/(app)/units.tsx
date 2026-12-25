import { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import {
  Card,
  ErrorBanner,
  Field,
  GhostButton,
  LoadingView,
  PageHeader,
  Screen,
  StatusPill,
  textStyles,
} from "@/components/ui";
import { fetchUnits, type UnitRow } from "@/lib/data";
import { colors, spacing } from "@/lib/theme";

export default function UnitsScreen() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<UnitRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextPage: number, search: string) => {
    setError(null);
    try {
      const result = await fetchUnits(nextPage, search);
      setRows(result.rows);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load numbered units.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setPage(1);
    setLoading(true);
    void load(1, query);
  }, [load, query]);

  const pages = Math.max(1, Math.ceil(total / 100));

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        <PageHeader
          title="Numbered units"
          subtitle={`${total.toLocaleString()} ${total === 1 ? "unit" : "units"} · page ${page} of ${pages}`}
          back
        />
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Search code or serial"
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {error && <ErrorBanner message={error} />}
      </View>
      {loading ? (
        <LoadingView label="Loading numbered units…" />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load(page, query);
              }}
              tintColor={colors.brand}
            />
          }
          ListEmptyComponent={
            <Card>
              <Text style={textStyles.muted}>
                {query.trim() ? "No units match that search." : "No numbered units yet."}
              </Text>
            </Card>
          }
          ListFooterComponent={
            pages > 1 ? (
              <View style={styles.pager}>
                <GhostButton
                  label="Previous"
                  onPress={() => {
                    const next = Math.max(1, page - 1);
                    setPage(next);
                    setLoading(true);
                    void load(next, query);
                  }}
                  disabled={page <= 1}
                />
                <Text style={textStyles.small}>
                  Page {page} of {pages}
                </Text>
                <GhostButton
                  label="Next"
                  onPress={() => {
                    const next = Math.min(pages, page + 1);
                    setPage(next);
                    setLoading(true);
                    void load(next, query);
                  }}
                  disabled={page >= pages}
                />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Card>
              <View style={styles.rowTop}>
                <Text style={styles.code}>{item.code}</Text>
                <StatusPill status={item.status} />
              </View>
              <Text style={styles.model}>
                {[item.models?.make, item.models?.name].filter(Boolean).join(" ") || "—"}
              </Text>
              <Text style={textStyles.muted}>
                {[
                  item.serial_number ? `serial ${item.serial_number}` : null,
                  item.unit_cases
                    ? `case ${item.unit_cases.code}${item.unit_cases.name ? ` · ${item.unit_cases.name}` : ""}`
                    : "No case",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </Card>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  code: { fontSize: 14, fontWeight: "700", color: colors.brand, fontFamily: "Courier" },
  model: { marginTop: spacing.sm, marginBottom: 4, fontSize: 14, fontWeight: "600", color: colors.ink },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
});
