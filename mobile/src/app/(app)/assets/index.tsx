import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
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
import { fetchAssets, type AssetListRow } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

const KINDS = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
];

export default function AssetsScreen() {
  const router = useRouter();
  const online = useOnline();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AssetListRow[]>([]);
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
      const result = await fetchAssets(query, kind, page);
      setRows(result.rows);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load assets.");
    } finally {
      setLoading(false);
    }
  }, [query, kind, page, online]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / 50));

  return (
    <Screen>
      <PageHeader
        title="Assets"
        subtitle={`${total.toLocaleString()} ${total === 1 ? "item" : "items"}${query ? ` matching “${query}”` : ""} · read-only`}
        back
      />

      <View style={styles.toolbar}>
        <View style={styles.filters}>
          {KINDS.map((option) => (
            <Pressable
              key={option.value}
              onPress={() => {
                setKind(option.value);
                setPage(1);
                setLoading(true);
              }}
              style={[styles.filterPill, kind === option.value && styles.filterPillActive]}
            >
              <Text
                style={[
                  styles.filterText,
                  kind === option.value && styles.filterTextActive,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Field
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setPage(1);
            setLoading(true);
          }}
          placeholder="Search tag, name, serial"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingView label="Loading assets…" />
      ) : !online && rows.length === 0 ? (
        <Card>
          <Text style={textStyles.muted}>
            Connect to the internet to load assets.
          </Text>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <Text style={textStyles.muted}>Nothing matches.</Text>
        </Card>
      ) : (
        <>
          <TableShell minWidth={820}>
            <TableHeadRow>
              <Text style={[tableStyles.th, { width: 180 }]}>Name</Text>
              <Text style={[tableStyles.th, { width: 105 }]}>Tag</Text>
              <Text style={[tableStyles.th, { width: 80 }]}>Kind</Text>
              <Text style={[tableStyles.th, { width: 110 }]}>Serial / Qty</Text>
              <Text style={[tableStyles.th, { width: 130 }]}>Location</Text>
              <Text style={[tableStyles.th, { width: 105 }]}>Status</Text>
            </TableHeadRow>
            {rows.map((item) => (
              <TableDataRow
                key={item.id}
                onPress={() => router.push(`/(app)/assets/${item.id}` as never)}
              >
                <View style={{ width: 180 }}>
                  <Text style={[tableStyles.td, { fontWeight: "600" }]} numberOfLines={1}>
                    {item.name ?? "—"}
                  </Text>
                  {item.models?.name ? (
                    <Text style={tableStyles.tdSub} numberOfLines={1}>
                      {[item.models.make, item.models.name].filter(Boolean).join(" ")}
                    </Text>
                  ) : null}
                </View>
                <Text style={[tableStyles.tdMono, { width: 105 }]} numberOfLines={1}>
                  {item.asset_tag ?? "—"}
                </Text>
                <Text style={[tableStyles.td, { width: 80, textTransform: "capitalize" }]}>
                  {item.kind}
                </Text>
                <Text style={[tableStyles.td, { width: 110 }]} numberOfLines={1}>
                  {item.kind === "bulk"
                    ? `${item.quantity ?? "—"} units`
                    : (item.serial_number ?? "—")}
                </Text>
                <Text style={[tableStyles.tdMuted, { width: 130 }]} numberOfLines={1}>
                  {item.locations?.name ?? "—"}
                </Text>
                <View style={{ width: 105 }}>
                  <StatusPill status={item.status} />
                </View>
              </TableDataRow>
            ))}
          </TableShell>

          {pages > 1 && (
            <View style={styles.pager}>
              <GhostButton
                label="Previous"
                disabled={page <= 1}
                onPress={() => {
                  const next = Math.max(1, page - 1);
                  setPage(next);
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
                  const next = Math.min(pages, page + 1);
                  setPage(next);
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
  toolbar: { gap: spacing.md },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  filterPill: {
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    backgroundColor: colors.soft,
  },
  filterPillActive: { backgroundColor: colors.brandSoft },
  filterText: { fontSize: 13, fontWeight: "500", color: colors.muted },
  filterTextActive: { color: colors.brand, fontWeight: "600" },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});
