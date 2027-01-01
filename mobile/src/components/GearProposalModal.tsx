import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "@/components/text";
import { Field, GhostButton, PrimaryButton } from "@/components/ui";
import { rpcMessage, supabase } from "@/lib/supabase";
import type { GearRequestRow } from "@/lib/data";
import { colors, spacing } from "@/lib/theme";

type PickAsset = {
  id: string;
  model_id: string | null;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  quantity: number | null;
  models: { name: string | null; make: string | null } | null;
};

type PickGroup = {
  key: string;
  label: string;
  rows: PickAsset[];
};

type PickDisplay =
  | { kind: "group"; group: PickGroup }
  | { kind: "single"; asset: PickAsset };

function assetTitle(asset: PickAsset): string {
  return (
    asset.name?.trim() ||
    asset.models?.name?.trim() ||
    asset.asset_tag?.trim() ||
    "Unnamed asset"
  );
}

function assetSubtitle(asset: PickAsset): string | null {
  const title = assetTitle(asset);
  const tag = asset.asset_tag?.trim();
  return tag && tag !== title ? tag : null;
}

function groupAssets(assets: PickAsset[]): PickDisplay[] {
  const display: PickDisplay[] = [];
  const groups = new Map<string, PickGroup>();
  for (const asset of assets) {
    if (asset.kind !== "serialized" || !asset.model_id) {
      display.push({ kind: "single", asset });
      continue;
    }
    let group = groups.get(asset.model_id);
    if (!group) {
      group = {
        key: asset.model_id,
        label:
          asset.models?.name?.trim() ||
          asset.asset_tag?.trim() ||
          "Unnamed model",
        rows: [],
      };
      groups.set(asset.model_id, group);
      display.push({ kind: "group", group });
    }
    group.rows.push(asset);
  }
  for (const group of groups.values()) {
    group.rows.sort((a, b) =>
      (a.asset_tag ?? "").localeCompare(b.asset_tag ?? ""),
    );
  }
  return display;
}

function CheckBox({ checked, partial = false, disabled = false }: {
  checked: boolean;
  partial?: boolean;
  disabled?: boolean;
}) {
  return (
    <View
      style={[
        styles.checkbox,
        checked && styles.checkboxChecked,
        disabled && styles.checkboxDisabled,
      ]}
    >
      {checked ? (
        <Ionicons name="checkmark" size={14} color={colors.white} />
      ) : partial ? (
        <Ionicons name="remove" size={14} color={colors.muted} />
      ) : null}
    </View>
  );
}

function targetFromRow(row: GearRequestRow): {
  label: string;
  detail: string;
} {
  if (row.assets) {
    return {
      label:
        [row.assets.asset_tag, row.assets.name].filter(Boolean).join(" · ") ||
        "Asset",
      detail: row.assets.kind === "bulk" ? "Bulk stock" : "Serialized asset",
    };
  }
  if (row.serialized_model_id) {
    return {
      label:
        [row.models?.make, row.models?.name].filter(Boolean).join(" ") ||
        "Serialized model",
      detail: "Serialized model",
    };
  }
  if (row.model_id) {
    return {
      label:
        [row.models?.make, row.models?.name].filter(Boolean).join(" ") ||
        "Model",
      detail: row.subrent ? "Sub-rented model" : "Numbered model count",
    };
  }
  if (row.case_id) {
    return {
      label:
        [row.unit_cases?.code, row.unit_cases?.name]
          .filter(Boolean)
          .join(" · ") || "Flight case",
      detail: "Flight case",
    };
  }
  return {
    label:
      [row.kits?.code, row.kits?.name].filter(Boolean).join(" · ") || "Kit",
    detail: "Kit",
  };
}

export default function GearProposalModal({
  projectId,
  editing,
  requests = [],
  existingAssetIds = [],
  onClose,
  onSaved,
}: {
  projectId: string;
  editing: GearRequestRow | null;
  requests?: GearRequestRow[];
  existingAssetIds?: string[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [assets, setAssets] = useState<PickAsset[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(!editing);
  const [assetsError, setAssetsError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pendingAssetIds = useMemo(() => {
    const ids = new Set<string>();
    for (const request of requests) {
      if (request.status === "pending" && request.asset_id) {
        ids.add(request.asset_id);
      }
    }
    return ids;
  }, [requests]);

  const pendingSerializedModelIds = useMemo(() => {
    const ids = new Set<string>();
    for (const request of requests) {
      if (request.status === "pending" && request.serialized_model_id) {
        ids.add(request.serialized_model_id);
      }
    }
    return ids;
  }, [requests]);

  const existingIds = useMemo(
    () => new Set(existingAssetIds),
    [existingAssetIds],
  );

  useEffect(() => {
    if (editing) return;
    let mounted = true;
    void supabase
      .from("assets")
      .select("id, model_id, asset_tag, name, kind, quantity, models(name, make)")
      .is("deleted_at", null)
      .order("asset_tag")
      .limit(500)
      .then(({ data, error: loadError }) => {
        if (!mounted) return;
        if (loadError) {
          setAssetsError("Could not load assets.");
        } else {
          setAssets((data ?? []) as unknown as PickAsset[]);
        }
        setAssetsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [editing]);

  const assetUnavailable = (asset: PickAsset) =>
    existingIds.has(asset.id) ||
    pendingAssetIds.has(asset.id) ||
    Boolean(asset.model_id && pendingSerializedModelIds.has(asset.model_id));

  const assetStatus = (asset: PickAsset): string | null => {
    if (existingIds.has(asset.id)) return "Already in project";
    if (
      pendingAssetIds.has(asset.id) ||
      (asset.model_id && pendingSerializedModelIds.has(asset.model_id))
    ) {
      return "Requested";
    }
    return null;
  };

  const filteredAssets = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return assets;
    return assets.filter((asset) =>
      [asset.asset_tag, asset.name, asset.models?.name, asset.models?.make]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(clean),
    );
  }, [assets, query]);

  const display = useMemo(
    () => groupAssets(filteredAssets),
    [filteredAssets],
  );

  const toggleAsset = (asset: PickAsset) => {
    if (assetUnavailable(asset)) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(asset.id)) next.delete(asset.id);
      else next.add(asset.id);
      return next;
    });
  };

  const toggleGroupSelect = (group: PickGroup) => {
    const available = group.rows.filter((row) => !assetUnavailable(row));
    if (available.length === 0) return;
    const allSelected = available.every((row) => selectedIds.has(row.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const row of available) {
        if (allSelected) next.delete(row.id);
        else next.add(row.id);
      }
      return next;
    });
  };

  const toggleGroupOpen = (key: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const submitSelected = async () => {
    if (saving || selectedIds.size === 0) return;
    const picked = assets.filter((asset) => selectedIds.has(asset.id));
    setSaving(true);
    setError(null);
    let sent = 0;
    let firstError: string | null = null;
    for (const asset of picked) {
      const { error: rpcError } = await supabase.rpc("create_gear_request", {
        p_project: projectId,
        p_asset: asset.id,
        p_model: null,
        p_serialized_model: null,
        p_case: null,
        p_kit: null,
        p_subrent: false,
        p_supplier: null,
        p_quantity: 1,
        p_notes: null,
      });
      if (rpcError) {
        firstError ??= rpcMessage(rpcError);
      } else {
        sent += 1;
      }
    }
    try {
      if (sent > 0) await onSaved();
      if (!firstError) {
        onClose();
      } else {
        setSelectedIds(new Set());
        setError(
          sent > 0
            ? `${sent} requested, ${picked.length - sent} could not be added — ${firstError}`
            : firstError,
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const updateEditing = async () => {
    if (!editing || saving) return;
    setSaving(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("update_gear_request", {
      p_request: editing.id,
      p_asset: editing.asset_id,
      p_model: editing.model_id,
      p_serialized_model: editing.serialized_model_id,
      p_case: editing.case_id,
      p_kit: editing.kit_id,
      p_subrent: editing.subrent,
      p_supplier: editing.supplier_id,
      p_quantity: editing.quantity,
      p_notes: notes.trim() || null,
    });
    if (rpcError) {
      setError(rpcMessage(rpcError));
      setSaving(false);
      return;
    }
    try {
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async () => {
    if (!editing || saving) return;
    setSaving(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("withdraw_gear_request", {
      p_request: editing.id,
    });
    if (rpcError) {
      setError(rpcMessage(rpcError));
      setSaving(false);
      return;
    }
    try {
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const editTarget = editing ? targetFromRow(editing) : null;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!saving) onClose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
          <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title}>
              {editing ? "Edit gear request" : "Propose gear"}
            </Text>
            <Pressable
              onPress={() => {
                if (!saving) onClose();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          {editing && editTarget ? (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.selectedBox}>
                <Text style={styles.selectedLabel}>Item</Text>
                <Text style={styles.selectedName}>{editTarget.label}</Text>
                <Text style={styles.selectedDetail}>{editTarget.detail}</Text>
              </View>
              <Field
                label="Note (optional)"
                value={notes}
                onChangeText={setNotes}
                editable={!saving}
                placeholder="Why is this needed?"
                multiline
                maxLength={200}
                inputStyle={styles.noteInput}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <PrimaryButton
                label={saving ? "Saving…" : "Save request"}
                onPress={() => void updateEditing()}
                loading={saving}
              />
              <GhostButton
                label={saving ? "Working…" : "Withdraw request"}
                onPress={() => void withdraw()}
                disabled={saving}
              />
            </ScrollView>
          ) : (
            <>
              <View style={styles.searchWrap}>
                <Field
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search assets"
                  autoCorrect={false}
                  editable={!saving}
                />
              </View>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.assetBody}
                keyboardShouldPersistTaps="handled"
              >
                {assetsLoading ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator size="small" color={colors.brand} />
                    <Text style={styles.mutedText}>Loading assets…</Text>
                  </View>
                ) : assetsError ? (
                  <Text style={styles.error}>{assetsError}</Text>
                ) : display.length === 0 ? (
                  <Text style={styles.mutedText}>No assets found.</Text>
                ) : (
                  <View style={styles.tableCard}>
                    <View style={styles.tableHeader}>
                      <Text style={styles.tableHeaderText}>Asset</Text>
                      <Text style={styles.tableHeaderText}>Qty</Text>
                    </View>
                    <View style={styles.divider} />
                    {display.map((entry, index) => {
                      const divider =
                        index > 0 ? <View style={styles.divider} /> : null;
                      if (entry.kind === "single") {
                        const asset = entry.asset;
                        const selected = selectedIds.has(asset.id);
                        const status = assetStatus(asset);
                        const disabled = Boolean(status);
                        return (
                          <View key={`single:${asset.id}`}>
                            {divider}
                            <Pressable
                              disabled={disabled || saving}
                              onPress={() => toggleAsset(asset)}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: selected, disabled }}
                              style={({ pressed }) => [
                                styles.assetRow,
                                pressed && !disabled && { backgroundColor: colors.soft },
                                disabled && { opacity: 0.55 },
                              ]}
                            >
                              <CheckBox
                                checked={selected}
                                disabled={disabled}
                              />
                              <View style={styles.assetCol}>
                                <Text style={styles.assetName} numberOfLines={2}>
                                  {assetTitle(asset)}
                                </Text>
                                {assetSubtitle(asset) ? (
                                  <Text style={styles.assetTag} numberOfLines={1}>
                                    {assetSubtitle(asset)}
                                  </Text>
                                ) : null}
                                {status ? (
                                  <View
                                    style={[
                                      styles.statusPill,
                                      status === "Requested"
                                        ? styles.statusRequested
                                        : status === "Already in project"
                                          ? styles.statusInProject
                                          : null,
                                    ]}
                                  >
                                    <Text style={styles.statusPillText}>
                                      {status}
                                    </Text>
                                  </View>
                                ) : !assetSubtitle(asset) ? (
                                  <Text style={styles.assetTag} numberOfLines={1}>
                                    {asset.kind}
                                  </Text>
                                ) : null}
                              </View>
                              <View style={styles.qtyPill}>
                                <Text style={styles.qtyText}>
                                  {asset.kind === "bulk"
                                    ? String(asset.quantity ?? 1)
                                    : "1"}
                                </Text>
                              </View>
                            </Pressable>
                          </View>
                        );
                      }

                      const group = entry.group;
                      const available = group.rows.filter(
                        (row) => !assetUnavailable(row),
                      );
                      const selectedCount = group.rows.filter((row) =>
                        selectedIds.has(row.id),
                      ).length;
                      const allSelected =
                        available.length > 0 &&
                        available.every((row) => selectedIds.has(row.id));
                      const partial =
                        selectedCount > 0 && !allSelected;
                      const expanded = openGroups.has(group.key);
                      const qty = group.rows.reduce(
                        (sum, row) => sum + (row.quantity ?? 1),
                        0,
                      );
                      return (
                        <View key={`group:${group.key}`}>
                          {divider}
                          <View style={styles.assetRow}>
                            <Pressable
                              onPress={() => toggleGroupSelect(group)}
                              disabled={available.length === 0 || saving}
                              hitSlop={6}
                              accessibilityRole="checkbox"
                              accessibilityState={{
                                checked: allSelected,
                                disabled: available.length === 0,
                              }}
                              accessibilityLabel={`Select all ${group.label}`}
                            >
                              <CheckBox
                                checked={allSelected}
                                partial={partial}
                                disabled={available.length === 0}
                              />
                            </Pressable>
                            <Pressable
                              onPress={() => toggleGroupOpen(group.key)}
                              accessibilityRole="button"
                              accessibilityLabel={`${expanded ? "Collapse" : "Expand"} ${group.label}`}
                              style={styles.groupToggle}
                            >
                              <Ionicons
                                name={
                                  expanded ? "chevron-down" : "chevron-forward"
                                }
                                size={15}
                                color={colors.muted}
                              />
                              <Text
                                style={[styles.assetName, styles.groupLabel]}
                                numberOfLines={2}
                              >
                                {group.label}
                              </Text>
                            </Pressable>
                            <View style={styles.qtyPill}>
                              <Text style={styles.qtyText}>{qty}</Text>
                            </View>
                          </View>
                          {expanded
                            ? group.rows.map((asset) => {
                                const selected = selectedIds.has(asset.id);
                                const status = assetStatus(asset);
                                const disabled = Boolean(status);
                                return (
                                  <Pressable
                                    key={asset.id}
                                    disabled={disabled || saving}
                                    onPress={() => toggleAsset(asset)}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{
                                      checked: selected,
                                      disabled,
                                    }}
                                    style={({ pressed }) => [
                                      styles.assetRow,
                                      styles.nestedRow,
                                      pressed &&
                                        !disabled && {
                                          backgroundColor: colors.soft,
                                        },
                                      disabled && { opacity: 0.55 },
                                    ]}
                                  >
                                    <CheckBox
                                      checked={selected}
                                      disabled={disabled}
                                    />
                                    <View style={styles.assetCol}>
                                      <Text
                                        style={[styles.assetName, styles.nestedName]}
                                        numberOfLines={2}
                                      >
                                        {assetTitle(asset)}
                                      </Text>
                                      <Text
                                        style={styles.assetTag}
                                        numberOfLines={1}
                                      >
                                        {assetSubtitle(asset) ??
                                          "Serialized asset"}
                                      </Text>
                                      {status ? (
                                        <View
                                          style={[
                                            styles.statusPill,
                                            status === "Requested"
                                              ? styles.statusRequested
                                              : status === "Already in project"
                                                ? styles.statusInProject
                                                : null,
                                          ]}
                                        >
                                          <Text style={styles.statusPillText}>
                                            {status}
                                          </Text>
                                        </View>
                                      ) : null}
                                    </View>
                                    <View style={styles.qtyPill}>
                                      <Text style={styles.qtyText}>1</Text>
                                    </View>
                                  </Pressable>
                                );
                              })
                            : null}
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
              <View style={styles.footer}>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <PrimaryButton
                  label={
                    saving
                      ? "Requesting…"
                      : `Request selected (${selectedIds.size})`
                  }
                  onPress={() => void submitSelected()}
                  loading={saving}
                  disabled={selectedIds.size === 0}
                />
              </View>
            </>
          )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  kav: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 17, 19, 0.45)",
    justifyContent: "flex-end",
  },
  scroll: {
    flexShrink: 1,
  },
  card: {
    maxHeight: "90%",
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "500",
    color: colors.ink,
  },
  body: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  searchWrap: {
    paddingTop: spacing.md,
  },
  assetBody: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  loadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  tableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  tableHeaderText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginHorizontal: 18,
  },
  assetRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: 18,
    paddingVertical: spacing.md,
  },
  nestedRow: {
    minHeight: 0,
    paddingTop: 8,
    paddingBottom: spacing.md,
    paddingLeft: 40,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
  },
  checkboxDisabled: {
    opacity: 0.5,
  },
  assetCol: {
    flex: 1,
    minWidth: 0,
  },
  assetName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  nestedName: {
    fontWeight: "400",
  },
  groupToggle: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  groupLabel: {
    flex: 1,
  },
  assetTag: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.brand,
  },
  statusPill: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.panel,
  },
  statusRequested: {
    backgroundColor: colors.brandSoft,
  },
  statusInProject: {
    backgroundColor: colors.infoSoft,
  },
  statusPillText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    color: colors.ink,
  },
  qtyPill: {
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.panel,
  },
  qtyText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.ink,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  selectedBox: {
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.soft,
    gap: 2,
  },
  selectedLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  selectedName: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  selectedDetail: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  noteInput: {
    minHeight: 72,
    paddingTop: spacing.md,
    textAlignVertical: "top",
  },
  error: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.negative,
  },
});
