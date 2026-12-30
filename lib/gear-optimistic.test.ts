import { describe, expect, it, vi } from "vitest";
import {
  beginOptimisticRemove,
  endOptimisticRemove,
  subscribe,
  snapshot,
} from "./gear-optimistic";

describe("gear-optimistic store", () => {
  it("hides ids on begin and emits to subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    beginOptimisticRemove(["a", "b"]);
    expect(snapshot()).toEqual(new Set(["a", "b"]));
    expect(listener).toHaveBeenCalled();
    unsubscribe();
    endOptimisticRemove(["a", "b"]);
  });

  it("unhides ids on end even when the action failed", () => {
    beginOptimisticRemove(["a"]);
    endOptimisticRemove(["a"]);
    expect(snapshot()).toEqual(new Set());
  });

  it("unions overlapping removals and only drops what is ended", () => {
    beginOptimisticRemove(["a", "b"]);
    beginOptimisticRemove(["b", "c"]);
    expect(snapshot()).toEqual(new Set(["a", "b", "c"]));
    endOptimisticRemove(["b"]);
    expect(snapshot()).toEqual(new Set(["a", "c"]));
    endOptimisticRemove(["a", "c"]);
  });
});
