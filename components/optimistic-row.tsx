"use client";

import type { ReactNode } from "react";
import { useHiddenGearLines } from "@/lib/gear-optimistic";

// Server-rendered rows stay server-rendered: this client wrapper simply
// drops its (already streamed) children while an optimistic removal is in
// flight, so the row vanishes the moment the button is clicked.
export default function OptimisticRow({
  ids,
  children,
}: {
  ids: string[];
  children: ReactNode;
}) {
  const hidden = useHiddenGearLines();
  if (ids.every((id) => hidden.has(id))) return null;
  return <>{children}</>;
}
