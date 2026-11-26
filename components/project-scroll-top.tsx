"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Scroll to top on every route change within the project area, accounting
// for the sticky header so the first content (job id, status, client) isn't
// hidden behind it.
export default function ProjectScrollTop() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    // Header is sticky top-0 with py-3 (12px + 12px) + content ~24px = ~48px.
    // Scroll slightly above 0 so the header doesn't cover the first content.
    window.scrollTo({ top: -56, behavior: "instant" });
  }, [pathname, searchParams]);

  return null;
}