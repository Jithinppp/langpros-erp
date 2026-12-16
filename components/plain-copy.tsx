"use client";

import { useEffect } from "react";

// Copying rendered text normally puts the page's HTML on the clipboard too,
// so Excel/Word pastes the cell's font, colour and link instead of plain text.
// Keep only the text unless the selection is inside a field.
export default function PlainCopy() {
  useEffect(() => {
    const onCopy = (event: ClipboardEvent) => {
      const selection = window.getSelection()?.toString();
      if (!selection) return;
      const target = event.target;
      const active = document.activeElement;
      const inField = (node: unknown) =>
        node instanceof Element &&
        Boolean(node.closest("input, textarea, [contenteditable='true']"));
      if (inField(target) || inField(active)) return;
      event.preventDefault();
      event.clipboardData?.setData("text/plain", selection);
    };
    document.addEventListener("copy", onCopy);
    return () => document.removeEventListener("copy", onCopy);
  }, []);
  return null;
}
