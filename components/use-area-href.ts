"use client";

import { useCallback } from "react";
import { usePathname } from "next/navigation";
import { areaFromPath, areaHref } from "@/lib/area";

/** Build a canonical app path in the area the browser is currently in. */
export function useAreaHref() {
  const area = areaFromPath(usePathname());
  return useCallback((path: string) => areaHref(path, area), [area]);
}
