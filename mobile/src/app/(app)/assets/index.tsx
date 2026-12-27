import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/text";
import { useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  SkeletonRows,
  PageHeader,
  SearchField,
  Screen,
  SegmentedPills,
  StatusPill,
  TableDataRow,
  TableHeadRow,
  TableShell,
  tableStyles,
  textStyles,
} from "@/components/ui";
import { fetchAssets, type AssetListRow } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { spacing } from "@/lib/theme";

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
        <SearchField
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setPage(1);
            setLoading(true);
          }}
          placeholder="Search tag, name, serial"
        />
        <SegmentedPills
          value={kind}
          onChange={(value) => {
            setKind(value);
            setPage(1);
            setLoading(true);
          }}
          options={KINDS}
        />
      </View>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <SkeletonRows count={6} />
      ) : !online && rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load assets."
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="cube-outline"
            title="No assets found"
            hint={
              query.trim() || kind
                ? "Try a different search or clear the filters."
                : "Assets added in inventory will appear here."
            }
            actionLabel={query.trim() || kind ? "Clear filters" : "Refresh"}
            onAction={
              query.trim() || kind
                ? () => {
                    setQuery("");
                    setKind("");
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
                  <Text style={[tableStyles.td, { fontWeight: "500" }]} numberOfLines={1}>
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
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});
