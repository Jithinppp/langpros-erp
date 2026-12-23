"use client";

import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// One of the three Add gear containers. Serialized is always open; bulk and
// numbered units start collapsed behind a Show/Hide toggle.
export default function GearAddSection({
  title,
  hint,
  count,
  collapsible = true,
  defaultOpen = false,
  children,
}: {
  title: string;
  hint: string;
  count: number;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen || !collapsible);

  return (
    <section className="rounded-[var(--radius-popover)] bg-soft/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
            {title}
            <Badge variant="secondary" className="badge bg-page font-mono text-muted">
              {count}
            </Badge>
          </h3>
          <p className="mt-0.5 text-xs text-muted">{hint}</p>
        </div>
        {collapsible && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Hide" : "Show"}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </Button>
        )}
      </div>
      {open && <div className="mt-4">{children}</div>}
    </section>
  );
}
