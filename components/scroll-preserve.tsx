"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

// Keeps the page from jumping to the top after a form action (checkout,
// check-in, scan, ...) redirects back with ?ok=/ ?error=. Links still
// scroll to top as usual.
export default function ScrollPreserve() {
  const params = useSearchParams();

  useEffect(() => {
    const hadResult = params.has("ok") || params.has("error");
    if (!hadResult) return;
    const saved = sessionStorage.getItem("scrollY");
    if (saved) {
      const y = Number(saved);
      requestAnimationFrame(() => window.scrollTo(0, y));
      sessionStorage.removeItem("scrollY");
    }
  }, [params]);

  useEffect(() => {
    const onSubmit = () => {
      sessionStorage.setItem("scrollY", String(window.scrollY));
    };
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, []);

  return null;
}