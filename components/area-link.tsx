"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { areaFromPath, areaHref } from "@/lib/area";

/** A Link whose canonical /inv or /pm path is rewritten for the current area. */
export default function AreaLink({
  href,
  ...props
}: ComponentProps<typeof Link>) {
  const area = areaFromPath(usePathname());
  return (
    <Link
      href={typeof href === "string" ? areaHref(href, area) : href}
      {...props}
    />
  );
}
