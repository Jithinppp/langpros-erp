// Device codes are CATEGORYCODE-MODELCODE-NNNNN, e.g. REC-LBB08-00042.
// The prefix must leave room for the 5-digit number inside the sticker
// encoders' 26-byte limit.

export const MAX_DEVICE_PREFIX = 20;

export function deviceCodePrefix(
  categoryCode: string | null | undefined,
  modelCode: string | null | undefined,
): string | null {
  const category = (categoryCode ?? "").trim().toUpperCase();
  const model = (modelCode ?? "").trim().toUpperCase();
  if (!category || !model) return null;
  const prefix = `${category}-${model}`;
  return prefix.length <= MAX_DEVICE_PREFIX ? prefix : null;
}
