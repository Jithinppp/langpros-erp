"use client";

import { useCallback, useEffect, useRef } from "react";

// A modal dialog should never let the page behind it scroll. Lock the page
// while the dialog is open and release it when it closes.
export function useModalScrollLock() {
  const locked = useRef(false);

  const lock = useCallback(() => {
    if (locked.current) return;
    locked.current = true;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }, []);

  const unlock = useCallback(() => {
    if (!locked.current) return;
    locked.current = false;
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
  }, []);

  // Release the lock if the dialog goes away while open.
  useEffect(() => unlock, [unlock]);

  return { lock, unlock };
}
