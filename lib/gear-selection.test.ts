import { describe, expect, it } from "vitest";
import {
  clampQuantity,
  pickedPayload,
  setPickedQuantity,
  togglePicked,
} from "./gear-selection";

const bulkRow = {
  key: "a:bulk",
  asset_id: "bulk-1",
  fixedQty: false,
  maxQty: 50,
};
const serialRow = {
  key: "a:serial",
  asset_id: "serial-1",
  fixedQty: true,
};
const modelRow = {
  key: "m:1",
  model_id: "model-1",
  fixedQty: false,
  maxQty: 12,
};
const serializedModelRow = {
  key: "sm:1",
  serialized_model_id: "model-2",
  fixedQty: false,
  maxQty: 30,
};
const caseRow = {
  key: "c:1",
  case_id: "case-1",
  fixedQty: true,
};
const kitRow = {
  key: "k:1",
  kit_id: "kit-1",
  fixedQty: true,
};

describe("gear selection", () => {
  it("keeps the typed quantity for count rows and one for single assets", () => {
    let picked = togglePicked({}, bulkRow, 30);
    picked = togglePicked(picked, serialRow, 30);
    picked = togglePicked(picked, modelRow, 7);
    expect(pickedPayload(picked)).toEqual([
      { asset_id: "bulk-1", quantity: 30 },
      { asset_id: "serial-1", quantity: 1 },
      { model_id: "model-1", quantity: 7 },
    ]);
  });

  it("picks a serialized model group by count, not by one asset", () => {
    const picked = togglePicked({}, serializedModelRow, 30);
    expect(pickedPayload(picked)).toEqual([
      { serialized_model_id: "model-2", quantity: 30 },
    ]);
  });

  it("picks a flight case as one fixed line", () => {
    const picked = togglePicked({}, caseRow, 30);
    expect(pickedPayload(picked)).toEqual([
      { case_id: "case-1", quantity: 1 },
    ]);
  });

  it("picks a kit as one fixed line", () => {
    const picked = togglePicked({}, kitRow, 30);
    expect(pickedPayload(picked)).toEqual([
      { kit_id: "kit-1", quantity: 1 },
    ]);
  });

  it("clamps quantities to what is free", () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(999, 12)).toBe(12);
    const picked = togglePicked({}, bulkRow, 999);
    expect(picked["a:bulk"].quantity).toBe(50);
  });

  it("updates the quantity of a ticked row and ignores unticked ones", () => {
    let picked = togglePicked({}, bulkRow, 30);
    picked = setPickedQuantity(picked, "a:bulk", 12, 50);
    expect(picked["a:bulk"].quantity).toBe(12);
    picked = setPickedQuantity(picked, "a:other", 12, 50);
    expect(picked["a:other"]).toBeUndefined();
  });

  it("accumulates picks from several pages and unticks one", () => {
    let picked = togglePicked({}, bulkRow, 30);
    picked = togglePicked(picked, modelRow, 5);
    expect(Object.keys(picked)).toHaveLength(2);
    picked = togglePicked(picked, bulkRow, 30);
    expect(pickedPayload(picked)).toEqual([{ model_id: "model-1", quantity: 5 }]);
  });
});
