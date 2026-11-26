import { describe, it, expect } from "vitest";
import { locationFilter } from "./locations";

const loc = (id: string, name: string, parent_id: string | null = null) => ({
  id,
  name,
  parent_id,
});

const tree = [
  loc("wh", "Warehouse"),
  loc("rack", "Rack 1", "wh"),
  loc("shelf", "Shelf 2", "rack"),
  loc("office", "Office"),
  loc("orphan", "Loose", "missing"),
  loc("a", "A", "b"),
  loc("b", "B", "a"),
];

describe("locationFilter", () => {
  it("labels a location with its full path", () => {
    expect(locationFilter(tree).options).toContainEqual({
      id: "shelf",
      label: "Warehouse › Rack 1 › Shelf 2",
    });
  });

  it("sorts options by their path", () => {
    const labels = locationFilter(tree).options.map((option) => option.label);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
  });

  it("treats an unknown parent as a root", () => {
    expect(locationFilter(tree).options).toContainEqual({
      id: "orphan",
      label: "Loose",
    });
  });

  it("returns the whole subtree for a location", () => {
    expect(locationFilter(tree).ids("wh").sort()).toEqual([
      "rack",
      "shelf",
      "wh",
    ]);
  });

  it("terminates on a parent cycle", () => {
    const filtered = locationFilter(tree);
    expect(filtered.ids("a").sort()).toEqual(["a", "b"]);
    expect(filtered.options.find((option) => option.id === "a")?.label).toContain(
      "A",
    );
  });
});
