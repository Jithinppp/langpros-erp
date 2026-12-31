"use client";

import { useSyncExternalStore } from "react";

// Optimistic gear removal: a click hides the rows instantly while the server
// action runs, and endOptimisticRemove brings them back if it failed. Mirrors
// the store shape of lib/gear-busy.ts.
let hidden = new Set<string>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function beginOptimisticRemove(ids: string[]) {
  if (ids.length === 0) return;
  hidden = new Set([...hidden, ...ids]);
  emit();
}

export function endOptimisticRemove(ids: string[]) {
  if (ids.length === 0) return;
  const next = new Set(hidden);
  for (const id of ids) next.delete(id);
  hidden = next;
  emit();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function snapshot(): Set<string> {
  return hidden;
}

// Stable server snapshot: returning a fresh Set each call makes
// useSyncExternalStore loop during hydration.
const EMPTY_HIDDEN = new Set<string>();

export function useHiddenGearLines(): Set<string> {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY_HIDDEN);
}
