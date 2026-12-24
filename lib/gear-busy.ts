"use client";

import { useSyncExternalStore } from "react";

// Shared lock for gear removals: rapid clicks across rows queue one at a
// time instead of firing a storm of overlapping server actions.
let count = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function beginGearSave() {
  count += 1;
  emit();
}

export function endGearSave() {
  count = Math.max(0, count - 1);
  emit();
}

export function useGearBusy(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => count > 0,
    () => false,
  );
}
