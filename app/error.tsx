"use client";

import { useEffect } from "react";
import Link from "next/link";
import OrgName from "@/components/org-name";
import { Button } from "@/components/ui/button";

// A page-level crash keeps the app usable: the real error goes to the server
// log, the user gets a retry and a way home.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[page]", error.message);
  }, [error]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="glow-backdrop pointer-events-none absolute inset-0"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-7 flex justify-center">
          <OrgName />
        </div>
        <div className="card text-center">
          <h1 className="page-title">
            Something went wrong
          </h1>
          <p className="muted mt-2">
            The page could not load. Try again, and tell your administrator if it
            keeps happening.
          </p>
          <div className="mt-6 flex items-center justify-center gap-2">
            <Button type="button" onClick={reset} className="btn-primary">
              Try again
            </Button>
            <Link href="/" className="btn-ghost">
              Go home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
