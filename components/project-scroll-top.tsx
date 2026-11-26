"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Scroll to top on every route change within the project area.
// A redirect from `/pm/new` to `/pm/projects/:id` is a navigation;
// Next.js should scroll to top, but some layouts interfere.
export default function ProjectScrollTop() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    // The navigation has already happened; just ensure we're at the top.
    window.scrollTo(0, 0);
  }, [pathname, searchParams]);

  return null;
}