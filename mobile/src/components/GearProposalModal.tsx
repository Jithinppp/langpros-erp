import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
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

type ProposalTarget = {
  kind: "asset" | "model" | "serialized_model" | "case" | "kit" | "subrent";
  id: string;
  label: string;
  detail: string;
  fixed: boolean;
  supplierId?: string | null;
  requested?: boolean;
};

type ModelOption = {
  id: string;
  name: string;
  make: string | null;
  is_numbered: boolean;
};

type ModelAsset = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  models: { name: string | null; make: string | null } | null;
};

function modelOptionLabel(model: ModelOption): string {
  return (
    [model.make, model.name].filter(Boolean).join(" ") || "Unnamed model"
  );
}

function targetFromRow(row: GearRequestRow): ProposalTarget {
  if (row.asset_id) {
    return {
      kind: "asset",
      id: row.asset_id,
      label:
        [row.assets?.asset_tag, row.assets?.name].filter(Boolean).join(" · ") ||
        "Asset",
      detail: row.assets?.kind === "bulk" ? "Bulk stock" : "Serialized asset",
      fixed: row.assets?.kind !== "bulk",
    };
  }
  if (row.serialized_model_id) {
    return {
      kind: "serialized_model",
      id: row.serialized_model_id,
      label: [row.models?.make, row.models?.name].filter(Boolean).join(" ") ||
        "Serialized model",
      detail: "Serialized model",
      fixed: false,
    };
  }
  if (row.model_id) {
    return {
      kind: row.subrent ? "subrent" : "model",
      id: row.model_id,
      label:
        [row.models?.make, row.models?.name].filter(Boolean).join(" ") ||
        "Model",
      detail: row.subrent ? "Sub-rented model" : "Numbered model count",
      fixed: false,
      supplierId: row.supplier_id,
    };
  }
  if (row.case_id) {
    return {
      kind: "case",
      id: row.case_id,
      label:
        [row.unit_cases?.code, row.unit_cases?.name]
          .filter(Boolean)
          .join(" · ") || "Flight case",
      detail: "Flight case",
      fixed: true,
    };
  }
  return {
    kind: "kit",
    id: row.kit_id ?? "",
    label:
      [row.kits?.code, row.kits?.name].filter(Boolean).join(" · ") || "Kit",
    detail: "Kit",
    fixed: true,
  };
}

export default function GearProposalModal({
  projectId,
  editing,
  requests = [],
  onClose,
  onSaved,
}: {
  projectId: string;
  editing: GearRequestRow | null;
  requests?: GearRequestRow[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProposalTarget[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelListOpen, setModelListOpen] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [modelAssets, setModelAssets] = useState<ModelAsset[]>([]);
  const [loadingModelAssets, setLoadingModelAssets] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ProposalTarget | null>(() =>
    editing ? targetFromRow(editing) : null,
  );
  const [quantity, setQuantity] = useState(
    editing ? String(editing.quantity) : "1",
  );
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pendingKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const request of requests) {
      if (request.status !== "pending") continue;
      if (request.asset_id) keys.add(`asset:${request.asset_id}`);
      else if (request.serialized_model_id)
        keys.add(`serialized_model:${request.serialized_model_id}`);
      else if (request.model_id && request.subrent)
        keys.add(`subrent:${request.model_id}|${request.supplier_id ?? ""}`);
      else if (request.model_id) keys.add(`model:${request.model_id}`);
      else if (request.case_id) keys.add(`case:${request.case_id}`);
      else if (request.kit_id) keys.add(`kit:${request.kit_id}`);
    }
    return keys;
  }, [requests]);

  const isRequested = (target: {
    kind: string;
    id: string;
    supplierId?: string | null;
  }) =>
    pendingKeys.has(
      target.kind === "subrent"
        ? `subrent:${target.id}|${target.supplierId ?? ""}`
        : `${target.kind}:${target.id}`,
    );

  useEffect(() => {
    if (editing) return;
    let mounted = true;
    void supabase
      .from("models")
      .select("id, name, make, is_numbered")
      .is("deleted_at", null)
      .order("name")
      .limit(250)
      .then(({ data, error: loadError }) => {
        if (!mounted) return;
        if (!loadError) {
          setModels((data ?? []) as unknown as ModelOption[]);
        }
        setModelsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [editing]);

  const selectedModel = useMemo(
    () => models.find((model) => model.id === selectedModelId) ?? null,
    [models, selectedModelId],
  );

  const chooseModel = async (model: ModelOption) => {
    setSelectedModelId(model.id);
    setModelListOpen(false);
    setModelError(null);
    setLoadingModelAssets(true);
    setModelAssets([]);
    try {
      const { data, error: loadError } = await supabase
        .from("assets")
        .select("id, asset_tag, name, kind, models(name, make)")
        .eq("model_id", model.id)
        .is("deleted_at", null)
        .order("asset_tag")
        .limit(100);
      if (loadError) throw loadError;
      setModelAssets((data ?? []) as unknown as ModelAsset[]);
    } catch (err) {
      setModelError(
        err instanceof Error ? err.message : "Could not load model items.",
      );
    } finally {
      setLoadingModelAssets(false);
    }
  };

  const search = async () => {
    const raw = query.trim();
    if (!raw || searching) return;
    const clean = raw.replace(/[,%()]/g, " ");
    setSearching(true);
    setSearchError(null);
    try {
      const [assets, models, cases, kits, subrent] = await Promise.all([
        supabase
          .from("assets")
          .select("id, asset_tag, name, kind, models(name, make)")
          .is("deleted_at", null)
          .or(`asset_tag.ilike.%${clean}%,name.ilike.%${clean}%`)
          .limit(8),
        supabase
          .from("models")
          .select("id, name, make")
          .is("deleted_at", null)
          .eq("is_numbered", true)
          .or(`name.ilike.%${clean}%,make.ilike.%${clean}%`)
          .limit(8),
        supabase
          .from("unit_cases")
          .select("id, code, name")
          .is("deleted_at", null)
          .or(`code.ilike.%${clean}%,name.ilike.%${clean}%`)
          .limit(8),
        supabase
          .from("kits")
          .select("id, code, name")
          .is("deleted_at", null)
          .or(`code.ilike.%${clean}%,name.ilike.%${clean}%`)
          .limit(8),
        supabase
          .from("subrent_inventory")
          .select("id, model_id, quantity, supplier_id, models(name, make), suppliers(name)")
          .is("deleted_at", null)
          .eq("status", "active")
          .limit(80),
      ]);
      const firstError =
        assets.error ?? models.error ?? cases.error ?? kits.error ?? subrent.error;
      if (firstError) throw firstError;
      setResults([
        ...((assets.data ?? []) as unknown as {
          id: string;
          asset_tag: string | null;
          name: string | null;
          kind: string;
          models: { name: string | null; make: string | null } | null;
        }[]).map((hit) => ({
          kind: "asset" as const,
          id: hit.id,
          label:
            [hit.asset_tag, hit.name ?? hit.models?.name]
              .filter(Boolean)
              .join(" · ") || "Asset",
          detail: hit.kind === "bulk" ? "Bulk stock" : "Serialized asset",
          fixed: hit.kind !== "bulk",
        })),
        ...((models.data ?? []) as {
          id: string;
          name: string;
          make: string | null;
        }[]).map((hit) => ({
          kind: "model" as const,
          id: hit.id,
          label: [hit.make, hit.name].filter(Boolean).join(" ") || "Model",
          detail: "Numbered model count",
          fixed: false,
        })),
        ...((cases.data ?? []) as {
          id: string;
          code: string;
          name: string;
        }[]).map((hit) => ({
          kind: "case" as const,
          id: hit.id,
          label: [hit.code, hit.name].filter(Boolean).join(" · "),
          detail: "Flight case",
          fixed: true,
        })),
        ...((kits.data ?? []) as {
          id: string;
          code: string | null;
          name: string;
        }[]).map((hit) => ({
          kind: "kit" as const,
          id: hit.id,
          label: [hit.code, hit.name].filter(Boolean).join(" · "),
          detail: "Kit",
          fixed: true,
        })),
        ...((subrent.data ?? []) as unknown as {
          id: string;
          model_id: string;
          quantity: number;
          supplier_id: string | null;
          models: { name: string | null; make: string | null } | null;
          suppliers: { name: string | null } | null;
        }[])
          .map((hit) => ({
            kind: "subrent" as const,
            id: hit.model_id,
            supplierId: hit.supplier_id,
            label:
              [hit.models?.make, hit.models?.name].filter(Boolean).join(" ") ||
              "Sub-rented model",
            detail: `From ${hit.suppliers?.name ?? "supplier"} · qty ${hit.quantity}`,
            fixed: false,
          }))
          .filter((hit) => hit.label.toLowerCase().includes(clean.toLowerCase())),
      ].map((target) => ({
        ...target,
        requested: isRequested(target),
        kind: target.kind,
        id: target.id,
        supplierId: "supplierId" in target ? target.supplierId : undefined,
        label: target.label,
        detail: target.detail,
        fixed: target.fixed,
      })));
    } catch (err) {
      setResults([]);
      setSearchError(
        err instanceof Error ? err.message : "Could not search gear.",
      );
    } finally {
      setSearching(false);
    }
  };

  const submit = async () => {
    if (!selected || saving) return;
    const qty = selected.fixed ? 1 : Number(quantity.trim());
    if (!selected.fixed && (!Number.isInteger(qty) || qty < 1 || qty > 10000)) {
      setError("Quantity must be a whole number between 1 and 10000.");
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      p_asset: selected.kind === "asset" ? selected.id : null,
      p_model:
        selected.kind === "model" || selected.kind === "subrent"
          ? selected.id
          : null,
      p_serialized_model:
        selected.kind === "serialized_model" ? selected.id : null,
      p_case: selected.kind === "case" ? selected.id : null,
      p_kit: selected.kind === "kit" ? selected.id : null,
      p_subrent: selected.kind === "subrent",
      p_supplier: selected.kind === "subrent" ? selected.supplierId ?? null : null,
      p_quantity: qty,
      p_notes: notes.trim() || null,
    };
    const response = editing
      ? await supabase.rpc("update_gear_request", {
          p_request: editing.id,
          ...payload,
        })
      : await supabase.rpc("create_gear_request", {
          p_project: projectId,
          ...payload,
        });
    if (response.error) {
      setError(rpcMessage(response.error));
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
          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
          >
            {selected ? (
              <View style={styles.selectedBox}>
                <Text style={styles.selectedLabel}>Item</Text>
                <Text style={styles.selectedName}>{selected.label}</Text>
                <Text style={styles.selectedDetail}>{selected.detail}</Text>
                {!editing ? (
                  <Pressable
                    onPress={() => {
                      setSelected(null);
                      setResults([]);
                    }}
                    accessibilityRole="button"
                    style={styles.changeButton}
                  >
                    <Text style={styles.changeText}>Change item</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <>
                <View style={styles.modelBrowser}>
                  <Text style={styles.hint}>
                    Pick a model to add an individual item, or request a
                    numbered model count.
                  </Text>
                  <Pressable
                    onPress={() => setModelListOpen((open) => !open)}
                    accessibilityRole="button"
                    accessibilityLabel="Select model"
                    style={({ pressed }) => [
                      styles.dropdownTrigger,
                      pressed && { backgroundColor: colors.softHover },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.selectedLabel}>Model</Text>
                      <Text style={styles.dropdownValue} numberOfLines={1}>
                        {selectedModel
                          ? modelOptionLabel(selectedModel)
                          : "Select a model"}
                      </Text>
                    </View>
                    <Ionicons
                      name={modelListOpen ? "chevron-up" : "chevron-down"}
                      size={18}
                      color={colors.muted}
                    />
                  </Pressable>
                  {modelListOpen ? (
                    <View style={styles.dropdownList}>
                      {modelsLoading ? (
                        <View style={styles.dropdownLoading}>
                          <ActivityIndicator size="small" color={colors.brand} />
                          <Text style={styles.resultDetail}>
                            Loading models…
                          </Text>
                        </View>
                      ) : models.length === 0 ? (
                        <Text style={styles.resultDetail}>
                          No models found.
                        </Text>
                      ) : (
                        models.map((model) => (
                          <Pressable
                            key={model.id}
                            onPress={() => void chooseModel(model)}
                            accessibilityRole="button"
                            style={({ pressed }) => [
                              styles.dropdownOption,
                              pressed && { backgroundColor: colors.softHover },
                            ]}
                          >
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.resultLabel} numberOfLines={1}>
                                {modelOptionLabel(model)}
                              </Text>
                              <Text style={styles.resultDetail}>
                                {model.is_numbered
                                  ? "Numbered model"
                                  : "Serialized model"}
                              </Text>
                            </View>
                            <Ionicons
                              name="chevron-forward"
                              size={15}
                              color={colors.muted}
                            />
                          </Pressable>
                        ))
                      )}
                    </View>
                  ) : null}

                  {selectedModel ? (
                    <View style={styles.modelItems}>
                      {modelError ? (
                        <Text style={styles.error}>{modelError}</Text>
                      ) : null}
                      {selectedModel.is_numbered ? (
                        (() => {
                          const target: ProposalTarget = {
                            kind: "model",
                            id: selectedModel.id,
                            label: modelOptionLabel(selectedModel),
                            detail: "Numbered model count",
                            fixed: false,
                          };
                          const requested = isRequested(target);
                          return (
                            <Pressable
                              disabled={requested}
                              onPress={() => {
                                setSelected(target);
                                setResults([]);
                              }}
                              accessibilityRole="button"
                              style={({ pressed }) => [
                                styles.resultRow,
                                requested && { opacity: 0.55 },
                                pressed &&
                                  !requested && {
                                    backgroundColor: colors.softHover,
                                  },
                              ]}
                            >
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={styles.resultLabel}>
                                  {target.label}
                                </Text>
                                <Text style={styles.resultDetail}>
                                  Request numbered model count
                                </Text>
                              </View>
                              {requested ? (
                                <Text style={styles.resultDetail}>
                                  Requested
                                </Text>
                              ) : (
                                <Ionicons
                                  name="chevron-forward"
                                  size={16}
                                  color={colors.muted}
                                />
                              )}
                            </Pressable>
                          );
                        })()
                      ) : (
                        <>
                          {loadingModelAssets ? (
                            <View style={styles.dropdownLoading}>
                              <ActivityIndicator
                                size="small"
                                color={colors.brand}
                              />
                              <Text style={styles.resultDetail}>
                                Loading items…
                              </Text>
                            </View>
                          ) : (
                            <>
                              {(() => {
                                const groupTarget: ProposalTarget = {
                                  kind: "serialized_model",
                                  id: selectedModel.id,
                                  label: modelOptionLabel(selectedModel),
                                  detail: "Request multiple of this model",
                                  fixed: false,
                                };
                                const requested = isRequested(groupTarget);
                                return (
                                  <Pressable
                                    disabled={requested}
                                    onPress={() => {
                                      setSelected(groupTarget);
                                      setResults([]);
                                    }}
                                    accessibilityRole="button"
                                    style={({ pressed }) => [
                                      styles.resultRow,
                                      requested && { opacity: 0.55 },
                                      pressed &&
                                        !requested && {
                                          backgroundColor: colors.softHover,
                                        },
                                    ]}
                                  >
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                      <Text style={styles.resultLabel}>
                                        {groupTarget.label}
                                      </Text>
                                      <Text style={styles.resultDetail}>
                                        Request multiple of this model
                                      </Text>
                                    </View>
                                    {requested ? (
                                      <Text style={styles.resultDetail}>
                                        Requested
                                      </Text>
                                    ) : (
                                      <Ionicons
                                        name="chevron-forward"
                                        size={16}
                                        color={colors.muted}
                                      />
                                    )}
                                  </Pressable>
                                );
                              })()}
                              {modelAssets.length === 0 ? (
                                <Text style={styles.resultDetail}>
                                  No individual assets in this model.
                                </Text>
                              ) : (
                                modelAssets.map((asset) => {
                                  const target: ProposalTarget = {
                                    kind: "asset",
                                    id: asset.id,
                                    label:
                                      [
                                        asset.asset_tag,
                                        asset.name ?? asset.models?.name,
                                      ]
                                        .filter(Boolean)
                                        .join(" · ") || "Asset",
                                    detail:
                                      asset.kind === "bulk"
                                        ? "Bulk stock"
                                        : "Serialized asset",
                                    fixed: asset.kind !== "bulk",
                                  };
                                  const requested =
                                    isRequested({
                                      kind: "serialized_model",
                                      id: selectedModel.id,
                                    }) || isRequested(target);
                                  return (
                                    <Pressable
                                      key={asset.id}
                                      disabled={requested}
                                      onPress={() => {
                                        setSelected(target);
                                        setResults([]);
                                        if (target.fixed) setQuantity("1");
                                      }}
                                      accessibilityRole="button"
                                      style={({ pressed }) => [
                                        styles.resultRow,
                                        requested && { opacity: 0.55 },
                                        pressed &&
                                          !requested && {
                                            backgroundColor: colors.softHover,
                                          },
                                      ]}
                                    >
                                      <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text
                                          style={styles.resultLabel}
                                          numberOfLines={2}
                                        >
                                          {target.label}
                                        </Text>
                                        <Text style={styles.resultDetail}>
                                          {target.detail}
                                        </Text>
                                      </View>
                                      {requested ? (
                                        <Text style={styles.resultDetail}>
                                          Requested
                                        </Text>
                                      ) : (
                                        <Ionicons
                                          name="chevron-forward"
                                          size={16}
                                          color={colors.muted}
                                        />
                                      )}
                                    </Pressable>
                                  );
                                })
                              )}
                            </>
                          )}
                        </>
                      )}
                    </View>
                  ) : null}
                </View>

                <Text style={styles.hint}>
                  Or search by asset tag, numbered model, kit or flight case.
                </Text>
                <View style={styles.searchRow}>
                  <Field
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search gear"
                    returnKeyType="search"
                    onSubmitEditing={() => void search()}
                    style={{ flex: 1 }}
                  />
                  <GhostButton
                    label={searching ? "Searching…" : "Search"}
                    onPress={() => void search()}
                    disabled={searching || !query.trim()}
                  />
                </View>
                {searchError ? (
                  <Text style={styles.error}>{searchError}</Text>
                ) : null}
                {results.map((target) => (
                  <Pressable
                    key={`${target.kind}:${target.id}:${target.supplierId ?? ""}`}
                    disabled={Boolean(target.requested)}
                    onPress={() => {
                      setSelected(target);
                      setResults([]);
                      if (target.fixed) setQuantity("1");
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.resultRow,
                      target.requested && { opacity: 0.55 },
                      pressed && !target.requested && {
                        backgroundColor: colors.softHover,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.resultLabel} numberOfLines={2}>
                        {target.label}
                      </Text>
                      <Text style={styles.resultDetail}>{target.detail}</Text>
                    </View>
                    {target.requested ? (
                      <Text style={styles.resultDetail}>Requested</Text>
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.muted}
                      />
                    )}
                  </Pressable>
                ))}
              </>
            )}

            <Field
              label="Quantity"
              value={selected?.fixed ? "1" : quantity}
              onChangeText={setQuantity}
              editable={!selected?.fixed && !saving}
              keyboardType="number-pad"
              placeholder="1"
              maxLength={5}
            />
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
              label={
                saving
                  ? "Saving…"
                  : editing
                    ? "Save request"
                    : "Send request"
              }
              onPress={() => void submit()}
              loading={saving}
              disabled={!selected}
            />
            {editing ? (
              <GhostButton
                label={saving ? "Working…" : "Withdraw request"}
                onPress={() => void withdraw()}
                disabled={saving}
              />
            ) : null}
            {searching ? (
              <ActivityIndicator size="small" color={colors.brand} />
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 17, 19, 0.45)",
    justifyContent: "flex-end",
  },
  card: {
    maxHeight: "88%",
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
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
  hint: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  modelBrowser: {
    gap: spacing.sm,
  },
  dropdownTrigger: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  dropdownValue: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "500",
    color: colors.ink,
  },
  dropdownList: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    overflow: "hidden",
  },
  dropdownLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
  },
  dropdownOption: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  modelItems: {
    gap: spacing.sm,
  },
  resultRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  resultLabel: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "500",
    color: colors.ink,
  },
  resultDetail: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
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
  changeButton: {
    alignSelf: "flex-start",
    marginTop: spacing.xs,
  },
  changeText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.brand,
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
