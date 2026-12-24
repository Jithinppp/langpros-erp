export type PickedGear = {
  asset_id?: string;
  model_id?: string;
  serialized_model_id?: string;
  case_id?: string;
  kit_id?: string;
  quantity: number;
};

export type PickableRow = {
  key: string;
  asset_id?: string;
  model_id?: string;
  serialized_model_id?: string;
  case_id?: string;
  kit_id?: string;
  fixedQty: boolean;
  maxQty?: number;
};

export function clampQuantity(value: number, maxQty?: number): number {
  const floor = Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
  return maxQty != null ? Math.min(floor, Math.max(1, maxQty)) : floor;
}

// Tick a row on or off. Single assets always carry one; count rows keep the
// quantity typed beside the Add button, capped at what is free on the dates.
export function togglePicked(
  picked: Record<string, PickedGear>,
  row: PickableRow,
  quantity: number,
): Record<string, PickedGear> {
  if (picked[row.key]) {
    const next = { ...picked };
    delete next[row.key];
    return next;
  }
  const qty = row.fixedQty ? 1 : clampQuantity(quantity, row.maxQty);
  const item: PickedGear = row.serialized_model_id
    ? { serialized_model_id: row.serialized_model_id, quantity: qty }
    : row.case_id
      ? { case_id: row.case_id, quantity: 1 }
      : row.kit_id
        ? { kit_id: row.kit_id, quantity: 1 }
        : row.asset_id
        ? { asset_id: row.asset_id, quantity: qty }
        : { model_id: row.model_id, quantity: qty };
  return { ...picked, [row.key]: item };
}

export function setPickedQuantity(
  picked: Record<string, PickedGear>,
  key: string,
  quantity: number,
  maxQty?: number,
): Record<string, PickedGear> {
  if (!picked[key]) return picked;
  return {
    ...picked,
    [key]: { ...picked[key], quantity: clampQuantity(quantity, maxQty) },
  };
}

export function pickedPayload(picked: Record<string, PickedGear>): PickedGear[] {
  return Object.values(picked);
}
