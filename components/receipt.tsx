"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// One quiet receipt line for every mutation: redirect-based actions carry
// ?ok=, modal saves push the event below. role="status" announces politely.

const RECEIPT_EVENT = "app:receipt";

// Transient params: shown once (by this banner or the page that owns them),
// then wiped from the URL so refresh and revisit never replay stale banners.
const TRANSIENT = ["ok", "error", "deleted", "added", "lines"];

export function pushReceipt(message: string) {
  window.dispatchEvent(new CustomEvent(RECEIPT_EVENT, { detail: message }));
}

export default function ReceiptBanner() {
  const params = useSearchParams();
  const pathname = usePathname();
  // The URL receipt is derived, never stored; it is dismissed by remembering
  // which params object already showed it, so the same text can show again
  // after a fresh navigation.
  const [dismissedAt, setDismissedAt] = useState<object | null>(null);
  const [eventReceipt, setEventReceipt] = useState<string | null>(null);

  const urlOk = params.get("ok");
  const visible =
    eventReceipt ?? (urlOk && params !== dismissedAt ? urlOk : null);

  // Strip the transient params after the page has read them. replaceState
  // only rewrites the address bar — the router never sees it, so the page's
  // own banners keep rendering from the params they were served with.
  useEffect(() => {
    const next = new URLSearchParams(params.toString());
    let stripped = false;
    for (const key of TRANSIENT) {
      if (next.has(key)) {
        next.delete(key);
        stripped = true;
      }
    }
    if (stripped) {
      const query = next.toString();
      window.history.replaceState(
        window.history.state,
        "",
        query ? `${pathname}?${query}` : pathname,
      );
    }
  }, [params, pathname]);

  // Modal saves do not navigate; their receipt arrives as an event.
  useEffect(() => {
    const onReceipt = (event: Event) =>
      setEventReceipt((event as CustomEvent<string>).detail);
    window.addEventListener(RECEIPT_EVENT, onReceipt);
    return () => window.removeEventListener(RECEIPT_EVENT, onReceipt);
  }, []);

  // Fade so the line never lingers as decoration.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      setEventReceipt(null);
      setDismissedAt(params);
    }, 8000);
    return () => clearTimeout(timer);
  }, [visible, params]);

  if (!visible) return null;

  return (
    <p
      role="status"
      className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
    >
      {visible}
    </p>
  );
}
