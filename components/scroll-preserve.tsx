"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

const KEY = "scrollY";

// Keeps the page from jumping to the top after a form action (checkout,
// check-in, scan, ...) redirects back with ?ok=/ ?error=. Only the same page
// is restored: a redirect to a new page (e.g. a freshly created project)
// starts at the top. Links still scroll to top as usual.
export default function ScrollPreserve() {
  const params = useSearchParams();

  useEffect(() => {
    const hadResult = params.has("ok") || params.has("error");
    if (!hadResult) return;

    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);

    let saved: { path?: string; y?: number } | null = null;
    try {
      saved = raw ? JSON.parse(raw) : null;
    } catch {
      // Old plain-number entry; nothing to restore.
    }

    if (saved?.path === window.location.pathname && typeof saved.y === "number") {
      const y = saved.y;
      requestAnimationFrame(() => window.scrollTo(0, y));
    } else {
      requestAnimationFrame(() => window.scrollTo(0, 0));
    }
  }, [params]);

  useEffect(() => {
    const onSubmit = () => {
      sessionStorage.setItem(
        KEY,
        JSON.stringify({ path: window.location.pathname, y: window.scrollY }),
      );
    };
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, []);

  return null;
}
