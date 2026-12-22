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
type Icon =
  | "check"
  | "alert"
  | "plus"
  | "minus"
  | "user-plus"
  | "user-minus"
  | "trash";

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
  const alert = tone === "error" || tone.endsWith("removed");
  const variant =
    tone === "error"
      ? "error"
      : tone.endsWith("removed")
        ? "warning"
        : "success";
  const icon: Icon =
    tone === "gear"
      ? "plus"
      : tone === "gear-removed"
        ? "minus"
        : tone === "tech"
          ? "user-plus"
          : tone === "tech-removed"
            ? "user-minus"
            : tone === "error"
              ? "alert"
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
  const dismiss = () => {
    setEventToast(null);
    setDismissedAt(params);
  };

  return (
    <div
      role={alert ? "alert" : "status"}
      className={`fixed top-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] items-center gap-3 rounded-[var(--radius-popover)] p-4 shadow-toast sm:right-6 ${TOAST_VARIANTS[variant].card}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-white/70 ${TOAST_VARIANTS[variant].icon}`}
      >
        <ToastIcon icon={icon} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-5 font-[540] tracking-[-0.01em] text-ink">
          {title}
        </p>
        <p className="mt-0.5 text-[13px] leading-5 text-muted">
          {visible.message}
        </p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notification"
        className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-black/[0.06] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="m7 7 10 10M17 7 7 17" />
        </svg>
      </button>
    </div>
  );
}

const TOAST_VARIANTS = {
  success: {
    card: "bg-[var(--color-toast-success)]",
    icon: "text-[var(--color-toast-success-ink)]",
  },
  warning: {
    card: "bg-[var(--color-toast-warning)]",
    icon: "text-[var(--color-toast-warning-ink)]",
  },
  error: {
    card: "bg-[var(--color-toast-error)]",
    icon: "text-[var(--color-toast-error-ink)]",
  },
} as const;

// Generic notification glyphs: check for success, ! for danger, plus/minus for
// list changes, user +/- for crew. No literal hard-hat or cog metaphors.
function ToastIcon({ icon }: { icon: Icon }) {
  switch (icon) {
    case "alert":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="8.5" />
          <path d="m6 6 12 12" />
        </svg>
      );
    case "plus":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "minus":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M5 12h14" />
        </svg>
      );
    case "user-plus":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3.5 20c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
          <path d="M18 8v6M15 11h6" />
        </svg>
      );
    case "user-minus":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3.5 20c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
          <path d="M15 11h6" />
        </svg>
      );
    case "trash":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
          <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      );
    case "check":
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m2.5 12.5 4.5 4.5L16 7.5" />
          <path d="m11 15.5 2 2L21.5 7.5" />
        </svg>
      );
  }
}
