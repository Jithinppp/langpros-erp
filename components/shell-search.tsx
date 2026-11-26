"use client";

import { usePathname } from "next/navigation";
import SearchBox from "@/components/search-box";

// The shell's jump-to-asset field. The assets page owns search in its own
// filter bar, so there it steps out of the way instead of showing a second
// identical field.
export default function ShellSearch({
  className = "",
  wrapperClassName = "",
}: {
  className?: string;
  wrapperClassName?: string;
}) {
  const pathname = usePathname();
  if (pathname === "/inv/assets") return null;
  const box = (
    <SearchBox
      action="/inv/assets"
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
