import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import QRCode from "react-native-qrcode-svg";
import Text from "@/components/text";
import { AssetDetailSkeleton } from "@/components/skeletons";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  InfoRow,
  PageHeader,
  Pill,
  Screen,
  StatusPill,
} from "@/components/ui";
import { fetchAsset, type AssetDetail } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/network";
import { companyDay, formatDate, formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

function money(value: number | null | undefined): string | null {
  if (value == null) return null;
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function titleCase(value: string): string {
  return value.replace(/_/g, " ").replace(/^\w/, (char) => char.toUpperCase());
}

function AssetDetailScreenContent() {
  const { isFeatureEnabled } = useAuth();
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const router = useRouter();
  const online = useOnline();
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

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
  useRefreshHandler(load);

  if (loading) {
    return (
      <Screen>
        <AssetDetailSkeleton
          onBack={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(app)/(tabs)/assets" as never)
          }
        />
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
            title="You're offline"
            hint="Connect to the internet to load this asset."
          />
        ) : (
          <EmptyState
            title="Asset not found"
            hint="It may have been archived or deleted."
            actionLabel="Back to assets"
            onAction={() => router.replace("/(app)/(tabs)/assets" as never)}
          />
        )}
      </Screen>
    );
  }

  const qrValue = asset.asset_tag ?? asset.id;
  const modelName =
    [asset.models?.make, asset.models?.name].filter(Boolean).join(" ") ||
    null;
  const today = companyDay();
  const overdue = asset.schedules.some(
    (schedule) =>
      schedule.next_due_date &&
      schedule.next_due_date.slice(0, 10) < today,
  );
  const hireRate =
    asset.models?.day_rate != null || asset.models?.week_rate != null
      ? [
          asset.models.day_rate != null
            ? `${money(asset.models.day_rate)}/day`
            : null,
          asset.models.week_rate != null
            ? `${money(asset.models.week_rate)}/week`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : null;
  const customEntries = Object.entries(asset.custom_fields ?? {}).filter(
    ([, value]) => value !== null && value !== undefined && value !== "",
  );

  return (
    <>
      <Screen>
        <View style={styles.headerBlock}>
          <View style={styles.topRow}>
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace("/(app)/(tabs)/assets" as never)
              }
              style={styles.backButton}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={24} color={colors.ink} />
            </Pressable>
            <Text style={styles.headerAssetId} numberOfLines={1}>
              {asset.asset_tag ?? asset.id}
            </Text>
          </View>
          <Text style={styles.pageTitle}>
            {asset.name ?? asset.models?.name ?? "Unnamed asset"}
          </Text>
          <View style={styles.statusRow}>
            <StatusPill status={asset.status} />
          </View>
        </View>
        {error && <ErrorBanner message={error} />}

        <Card style={styles.identityCard}>
          <View style={styles.qrBox}>
            <QRCode
              value={qrValue}
              size={122}
              color={colors.ink}
              backgroundColor={colors.white}
              quietZone={6}
            />
          </View>
          <View style={styles.identityText}>
            <Text style={styles.eyebrow}>Asset ID</Text>
            <Text style={styles.assetId} selectable>
              {asset.asset_tag ?? asset.id}
            </Text>
            <Text style={styles.identityName} numberOfLines={2}>
              {asset.name ?? asset.models?.name ?? "Unnamed asset"}
            </Text>
            <View style={styles.pills}>
              <Pill label={asset.kind} tone="muted" />
              {asset.condition ? (
                <Pill label={asset.condition} tone="positive" />
              ) : null}
              {asset.ownership ? (
                <Pill label={asset.ownership} tone="brand" />
              ) : null}
            </View>
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Details</Text>
          <InfoRow label="Model" value={modelName} />
          <InfoRow label="Category" value={asset.category_name} />
          <InfoRow label="Serial number" value={asset.serial_number} />
          <InfoRow label="Barcode" value={asset.barcode} />
          <InfoRow label="Supplier serial" value={asset.supplier_serial} />
          {asset.kind === "bulk" && (
            <InfoRow
              label="Stock"
              value={`${asset.quantity ?? 0} on hand${asset.min_stock ? ` · min ${asset.min_stock}` : ""}`}
            />
          )}
          <InfoRow label="Location" value={asset.locations?.name} />
          <InfoRow label="In kit" value={asset.kit?.name} />
          <InfoRow label="Hire rate" value={hireRate} />
          <InfoRow label="Case number" value={asset.case_number} />
          <InfoRow
            label="Warranty until"
            value={
              asset.warranty_until ? formatDate(asset.warranty_until) : null
            }
          />
          <InfoRow label="Notes" value={asset.notes} />
          {customEntries.map(([key, value]) => (
            <InfoRow
              key={key}
              label={key}
              value={
                typeof value === "string" || typeof value === "number"
                  ? String(value)
                  : JSON.stringify(value)
              }
            />
          ))}
          <InfoRow label="Record ID" value={asset.id} />
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Photos</Text>
          {asset.images.length === 0 ? (
            <Text style={styles.emptyText}>No photos yet.</Text>
          ) : (
            <View style={styles.photoGrid}>
              {asset.images.map((photo) => (
                <Pressable
                  key={photo.id}
                  onPress={() => setPhotoUrl(photo.url)}
                  accessibilityRole="button"
                  accessibilityLabel={`View photo of ${asset.name ?? "asset"}`}
                  style={({ pressed }) => [
                    styles.photoTile,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Image
                    source={{ uri: photo.url }}
                    style={styles.photo}
                    contentFit="cover"
                    transition={150}
                  />
                </Pressable>
              ))}
            </View>
          )}
        </Card>

        {isFeatureEnabled("maintenance") ? (
        <Card>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Maintenance</Text>
            {overdue ? <Pill label="Overdue" tone="negative" /> : null}
          </View>
          {asset.schedules.length === 0 ? (
            <Text style={styles.emptyText}>
              No recurring maintenance scheduled.
            </Text>
          ) : (
            <View style={styles.list}>
              {asset.schedules.map((schedule) => {
                const isOverdue = Boolean(
                  schedule.next_due_date &&
                    schedule.next_due_date.slice(0, 10) < today,
                );
                return (
                  <View key={schedule.id} style={styles.scheduleRow}>
                    <View style={styles.rowMain}>
                      <Text style={styles.rowTitle}>{schedule.name}</Text>
                      <Text style={styles.rowMeta}>
                        {titleCase(schedule.type)} · {schedule.frequency} · every{" "}
                        {schedule.interval}
                      </Text>
                      {schedule.notes ? (
                        <Text style={styles.rowSub}>{schedule.notes}</Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.dueText,
                        { color: isOverdue ? colors.negative : colors.warning },
                      ]}
                    >
                      {formatWhen(schedule.next_due_date)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {asset.maintenance_records.length > 0 ? (
            <>
              <Text style={styles.subSectionTitle}>Recent records</Text>
              <View style={styles.list}>
                {asset.maintenance_records.map((record) => (
                  <View key={record.id} style={styles.recordRow}>
                    <View style={styles.rowMain}>
                      <Text style={styles.rowTitle}>
                        {titleCase(record.type)}
                      </Text>
                      {record.description ? (
                        <Text style={styles.rowSub}>{record.description}</Text>
                      ) : null}
                      {record.performed_by || record.cost != null ? (
                        <Text style={styles.rowMeta}>
                          {[
                            record.performed_by,
                            record.cost != null ? money(record.cost) : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.rowMeta}>{formatDate(record.date)}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text style={styles.emptyText}>No maintenance logged yet.</Text>
          )}
        </Card>
        ) : null}

        <Card>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Booked</Text>
            {asset.bookings.length > 0 ? (
              <Pill label={String(asset.bookings.length)} tone="muted" />
            ) : null}
          </View>
          {asset.bookings.length === 0 ? (
            <Text style={styles.emptyText}>Not on any upcoming project.</Text>
          ) : (
            <View style={styles.list}>
              {asset.bookings.map((booking) => (
                <Pressable
                  key={booking.id}
                  onPress={() =>
                    router.push(
                      `/(app)/projects/${booking.project_id}` as never,
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Open project ${booking.job_id}`}
                  style={({ pressed }) => [
                    styles.bookingRow,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <View style={styles.rowMain}>
                    <View style={styles.bookingTop}>
                      <Text style={styles.bookingJob}>{booking.job_id}</Text>
                      <StatusPill status={booking.status} />
                    </View>
                    <Text style={styles.rowTitle} numberOfLines={2}>
                      {[booking.client_name, booking.event_name]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </Text>
                    <Text style={styles.rowMeta}>
                      {formatWhen(booking.load_in_date)} →{" "}
                      {formatWhen(booking.load_out_date)} · qty{" "}
                      {booking.quantity}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.muted}
                  />
                </Pressable>
              ))}
            </View>
          )}
        </Card>

        {(asset.purchases || asset.purchase_cost != null) && (
          <Card>
            <Text style={styles.sectionTitle}>Purchase</Text>
            {asset.purchases ? (
              <>
                <InfoRow label="Invoice" value={asset.purchases.invoice_no} />
                <InfoRow
                  label="Supplier"
                  value={asset.purchases.suppliers?.name}
                />
                <InfoRow
                  label="Purchase date"
                  value={
                    asset.purchases.purchase_date
                      ? formatDate(asset.purchases.purchase_date)
                      : null
                  }
                />
                <InfoRow
                  label="Invoice total"
                  value={money(asset.purchases.total_cost)}
                />
              </>
            ) : null}
            <InfoRow label="Purchase cost" value={money(asset.purchase_cost)} />
          </Card>
        )}

      </Screen>

      <Modal
        visible={photoUrl !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPhotoUrl(null)}
      >
        <View style={styles.photoBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPhotoUrl(null)}
            accessibilityRole="button"
            accessibilityLabel="Close photo"
          />
          {photoUrl ? (
            <Image
              source={{ uri: photoUrl }}
              style={styles.photoFull}
              contentFit="contain"
              transition={120}
            />
          ) : null}
          <Pressable
            onPress={() => setPhotoUrl(null)}
            accessibilityRole="button"
            accessibilityLabel="Close photo"
            style={styles.photoClose}
          >
            <Ionicons name="close" size={22} color={colors.white} />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    gap: spacing.sm,
  },
  topRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: -8,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAssetId: {
    fontFamily: monoFont,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.brand,
  },
  pageTitle: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  qrBox: {
    padding: spacing.xs,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  eyebrow: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  assetId: {
    fontFamily: monoFont,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "500",
    color: colors.brand,
  },
  identityName: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  pills: {
    marginTop: 4,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  photoTile: {
    width: "48%",
    aspectRatio: 1,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.soft,
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  list: {
    gap: spacing.md,
  },
  scheduleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  recordRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  bookingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  rowSub: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  rowMeta: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  dueText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  subSectionTitle: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.muted,
  },
  bookingTop: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  bookingJob: {
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.brand,
  },
  photoBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  photoFull: {
    width: "100%",
    height: "82%",
  },
  photoClose: {
    position: "absolute",
    top: 56,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
});


export default function AssetDetailScreen() {
  return (
    <FeatureGate feature="assets">
      <AssetDetailScreenContent />
    </FeatureGate>
  );
}
