"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// The one notification channel: redirect-based actions carry ?ok=, ?error= or
// a named item param, in-page saves push an event. role=status/alert announces
// without stealing focus. The icon says what moved, the colour says add/remove.

const RECEIPT_EVENT = "app:receipt";

// Transient params: shown once, then wiped from the URL so refresh and
// revisit never replay a stale notification.
const TRANSIENT = [
  "ok",
  "error",
  "deleted",
  "added",
  "lines",
  "gear_removed",
  "tech_added",
  "tech_removed",
];

type Tone =
  | "success"
  | "error"
  | "gear"
  | "gear-removed"
  | "tech"
  | "tech-removed"
  | "removed";
type Toast = { tone: Tone; message: string };
type Icon = "check" | "cross" | "gear" | "hat" | "trash";

function push(tone: Tone, message: string) {
  window.dispatchEvent(
    new CustomEvent<Toast>(RECEIPT_EVENT, { detail: { tone, message } }),
  );
}

export function pushReceipt(message: string) {
  push("success", message);
}

export function pushGearReceipt(item: string) {
  push("gear", item);
}

// Confirm dialogs call this after a server action that did not navigate.
export function pushNamedReceipt(
  tone: "gear-removed" | "tech-removed" | "removed",
  message: string,
) {
  push(tone, message);
}

export function pushTechReceipt(name: string) {
  push("tech", name);
}

export default function ReceiptBanner() {
  const params = useSearchParams();
  const pathname = usePathname();
  // The URL notification is derived, never stored; dismissing remembers which
  // params object already showed it, so the same text can show again after a
  // fresh navigation.
  const [dismissedAt, setDismissedAt] = useState<object | null>(null);
  const [eventToast, setEventToast] = useState<Toast | null>(null);

  const urlToast: Toast | null = (() => {
    const named: [string, Tone][] = [
      ["error", "error"],
      ["gear_removed", "gear-removed"],
      ["tech_removed", "tech-removed"],
      ["tech_added", "tech"],
    ];
    for (const [param, tone] of named) {
      const value = params.get(param);
      if (value) return { tone, message: value };
    }
    const ok = params.get("ok");
    return ok ? { tone: "success", message: ok } : null;
  })();
  const visible =
    eventToast ?? (urlToast && params !== dismissedAt ? urlToast : null);

  // Strip the transient params after the page has read them. replaceState
  // only rewrites the address bar — the router never sees it, so the page's
  // own state keeps rendering from the params it was served with.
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

  // Saves that stay on the page deliver their notification as an event.
  useEffect(() => {
    const onReceipt = (event: Event) =>
      setEventToast((event as CustomEvent<Toast>).detail);
    window.addEventListener(RECEIPT_EVENT, onReceipt);
    return () => window.removeEventListener(RECEIPT_EVENT, onReceipt);
  }, []);

  // A notification fades so it never lingers as decoration.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      setEventToast(null);
      setDismissedAt(params);
    }, 8000);
    return () => clearTimeout(timer);
  }, [visible, params]);

  if (!visible) return null;

  const tone = visible.tone;
  const danger = tone === "error" || tone.endsWith("removed");
  const icon: Icon = tone.startsWith("gear")
    ? "gear"
    : tone.startsWith("tech")
      ? "hat"
      : tone === "error"
        ? "cross"
        : tone === "removed"
          ? "trash"
          : "check";
  const title =
    tone === "gear"
      ? "Added to gear list"
      : tone === "gear-removed"
        ? "Removed from gear list"
        : tone === "tech"
          ? "Added to crew"
          : tone === "tech-removed"
            ? "Removed from crew"
            : tone === "removed"
              ? "Removed"
              : tone === "error"
                ? "Something went wrong"
                : "Saved successfully";
  const tint = danger
    ? "#fff1f0_0%,#fff8f7_18%,#fff_40%"
    : "#e9f8f0_0%,#f7fcfa_18%,#fff_40%";
  const bodyColor = danger ? "text-[#9A3D37]" : "text-[#3F6653]";
  const dismiss = () => {
    setEventToast(null);
    setDismissedAt(params);
  };

  return (
    <div
      role={danger ? "alert" : "status"}
      className="fixed top-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] items-center gap-3 overflow-hidden rounded-2xl border border-line bg-white p-4 shadow-[0_8px_28px_rgba(16,17,20,0.12)] sm:right-6"
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,${tint})]`}
      />
      <span
        aria-hidden="true"
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${danger ? "bg-[#D92D20]" : "bg-[#149E61]"}`}
      >
        {icon === "gear" ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="6.5" />
            <circle cx="12" cy="12" r="2" />
            <path d="M12 5.5V3.5M12 20.5v-2M5.5 12h-2M20.5 12h-2M7.2 7.2 5.8 5.8M18.2 18.2l-1.4-1.4M7.2 16.8l-1.4 1.4M18.2 5.8l-1.4 1.4" />
          </svg>
        ) : icon === "hat" ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5.5a7.5 7.5 0 0 0-7.5 7.5v1h15v-1A7.5 7.5 0 0 0 12 5.5Z" />
            <path d="M3 17h18" />
            <path d="M12 5.5v-2" />
          </svg>
        ) : icon === "cross" ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="m7 7 10 10M17 7 7 17" />
          </svg>
        ) : icon === "trash" ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        )}
      </span>
      <div className="relative min-w-0 flex-1">
        <p className="text-sm leading-5 font-semibold text-ink">{title}</p>
        <p className={`mt-1 text-[13px] leading-5 ${bodyColor}`}>
          {visible.message}
        </p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notification"
        className="relative -m-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-black/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="m7 7 10 10M17 7 7 17" />
        </svg>
      </button>
    </div>
  );
}
