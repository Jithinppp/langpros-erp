import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/text";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingView,
  PageHeader,
  Pill,
  Screen,
  StatusPill,
  textStyles,
} from "@/components/ui";
import { fetchAsset, type AssetDetail } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { formatDate } from "@/lib/format";
import { colors, spacing } from "@/lib/theme";

function money(value: number | null | undefined): string | null {
  if (value == null) return null;
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function AssetDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const router = useRouter();
  const online = useOnline();
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      setAsset(await fetchAsset(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this asset.");
    } finally {
      setLoading(false);
    }
  }, [id, online]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <Screen>
        <PageHeader title="Asset" back />
        <LoadingView label="Loading asset…" />
      </Screen>
    );
  }
  if (!asset) {
    return (
      <Screen>
        <PageHeader title="Asset" back />
        {error && <ErrorBanner message={error} />}
        {!online ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load this asset."
          />
        ) : (
          <EmptyState
            icon="cube-outline"
            title="Asset not found"
            hint="It may have been archived or deleted."
            actionLabel="Back to assets"
            onAction={() => router.replace("/(app)/(tabs)/assets" as never)}
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader
        title={asset.asset_tag ?? "Asset"}
        subtitle={asset.name ?? asset.models?.name ?? "Unnamed asset"}
        back
        right={<StatusPill status={asset.status} />}
      />
      {error && <ErrorBanner message={error} />}

      <View style={styles.pills}>
        <Pill label={asset.kind} tone="muted" />
        {asset.condition ? <Pill label={asset.condition} tone="positive" /> : null}
        {asset.ownership ? <Pill label={asset.ownership} tone="brand" /> : null}
      </View>

      <Card>
        <Text style={styles.sectionTitle}>Details</Text>
        <InfoRow label="Model" value={[asset.models?.make, asset.models?.name].filter(Boolean).join(" ")} />
        <InfoRow label="Location" value={asset.locations?.name} />
        <InfoRow label="Serial number" value={asset.serial_number} />
        <InfoRow label="Barcode" value={asset.barcode} />
        <InfoRow label="Supplier serial" value={asset.supplier_serial} />
        {asset.kind === "bulk" && (
          <InfoRow
            label="Stock"
            value={`${asset.quantity ?? 0} on hand${asset.min_stock ? ` · min ${asset.min_stock}` : ""}`}
          />
        )}
        <InfoRow label="Case number" value={asset.case_number} />
        <InfoRow label="Warranty until" value={asset.warranty_until ? formatDate(asset.warranty_until) : null} />
        <InfoRow label="Notes" value={asset.notes} />
      </Card>

      {(asset.purchases || asset.purchase_cost != null) && (
        <Card>
          <Text style={styles.sectionTitle}>Purchase</Text>
          {asset.purchases ? (
            <>
              <InfoRow label="Invoice" value={asset.purchases.invoice_no} />
              <InfoRow label="Supplier" value={asset.purchases.suppliers?.name} />
              <InfoRow
                label="Purchase date"
                value={asset.purchases.purchase_date ? formatDate(asset.purchases.purchase_date) : null}
              />
              <InfoRow label="Invoice total" value={money(asset.purchases.total_cost)} />
            </>
          ) : null}
          <InfoRow label="Purchase cost" value={money(asset.purchase_cost)} />
        </Card>
      )}

      <Text style={[textStyles.small, { textAlign: "center" }]}>
        Read-only on mobile · edit inventory details in the web app.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
    marginBottom: spacing.md,
  },
});
