import type { AssetKind } from "./types";

// One definition of "low" for the dashboard and the assets filter: a bulk
// line with a minimum set, at or under it. Serialized gear never runs low.
export function isLowStock(asset: {
  kind: AssetKind;
  quantity: number;
  min_stock: number;
}): boolean {
  return (
    asset.kind === "bulk" &&
    asset.min_stock > 0 &&
    asset.quantity <= asset.min_stock
  );
}
