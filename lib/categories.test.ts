import { describe, it, expect } from "vitest";
import { categoryOptions, categoryScope } from "./categories";
import type { Category } from "./types";

const cats: Category[] = [
  {
    id: "aud",
    parent_id: null,
    name: "Audio",
    code: "AUD",
    sort_order: 0,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  },
  {
    id: "mic",
    parent_id: "aud",
    name: "Microphones",
    code: null,
    sort_order: 0,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  },
  {
    id: "wl",
    parent_id: "mic",
    name: "Wireless",
    code: null,
    sort_order: 0,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  },
  {
    id: "vid",
    parent_id: null,
    name: "Video",
    code: "VID",
    sort_order: 1,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  },
];

describe("categoryOptions", () => {
  it("builds full breadcrumb paths sorted alphabetically", () => {
    expect(categoryOptions(cats)).toEqual([
      { id: "aud", name: "Audio", path: "Audio" },
      { id: "mic", name: "Microphones", path: "Audio / Microphones" },
      {
        id: "wl",
        name: "Wireless",
        path: "Audio / Microphones / Wireless",
      },
      { id: "vid", name: "Video", path: "Video" },
    ]);
  });
});

describe("categoryScope", () => {
  it("includes the root category and all descendants", () => {
    expect(categoryScope(cats, "aud")).toEqual(["aud", "mic", "wl"]);
    expect(categoryScope(cats, "vid")).toEqual(["vid"]);
  });

  it("returns empty array for unknown category id", () => {
    expect(categoryScope(cats, "missing")).toEqual([]);
  });

  it("does not infinite-loop if data has a cycle", () => {
    const cyclic = [
      { id: "a", parent_id: "b" },
      { id: "b", parent_id: "a" },
    ];
    expect(categoryScope(cyclic, "a")).toEqual(["a", "b"]);
  });
});
