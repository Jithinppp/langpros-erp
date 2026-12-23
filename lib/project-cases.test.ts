import { describe, expect, it } from "vitest";
import { summarizeCaseUnits } from "./project-cases";

describe("summarizeCaseUnits", () => {
  it("totals units by model and keeps the flight-case breakdown", () => {
    const units = [
      { case_id: "c1", model_id: "m1", models: { name: "LBB", make: "Bosch" } },
      { case_id: "c1", model_id: "m1", models: { name: "LBB", make: "Bosch" } },
      { case_id: "c2", model_id: "m1", models: { name: "LBB", make: "Bosch" } },
      { case_id: "c2", model_id: "m2", models: { name: "SM58", make: "Shure" } },
    ];
    expect(summarizeCaseUnits(units)).toEqual([
      {
        modelId: "m1",
        label: "LBB",
        make: "Bosch",
        quantity: 3,
        byCase: { c1: 2, c2: 1 },
      },
      {
        modelId: "m2",
        label: "SM58",
        make: "Shure",
        quantity: 1,
        byCase: { c2: 1 },
      },
    ]);
  });

  it("skips units without a case or model", () => {
    expect(
      summarizeCaseUnits([
        { case_id: null, model_id: "m1", models: null },
        { case_id: "c1", model_id: null, models: null },
      ]),
    ).toEqual([]);
  });
});
