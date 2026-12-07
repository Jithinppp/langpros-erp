"use client";

import { usePathname } from "next/navigation";
import SearchBox from "@/components/search-box";

// The shell's jump-to-asset field. The assets page owns search in its own
// filter bar, so there it steps out of the way instead of showing a second
// identical field.
export default function ShellSearch({
  className = "",
  wrapperClassName = "",
  action = "/inv/assets",
}: {
  className?: string;
  wrapperClassName?: string;
  /** The area's assets page; the field hides there. */
  action?: string;
}) {
  const pathname = usePathname();
  if (pathname === action) return null;
  const box = (
    <SearchBox
      action={action}
      placeholder="Search assets"
      label="Search assets"
      className={className}
    />
  );
  return wrapperClassName ? (
    <div className={wrapperClassName}>{box}</div>
  ) : (
    box
  );
}
