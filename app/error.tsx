"use client";

import { useEffect } from "react";
import Link from "next/link";
import OrgName from "@/components/org-name";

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
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <OrgName />
        </div>
        <div className="card text-center">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Something went wrong
          </h1>
          <p className="muted mt-2">
            The page could not load. Try again — if it keeps failing, the
            database may need a pending migration.
          </p>
          <div className="mt-6 flex items-center justify-center gap-2">
            <button type="button" onClick={reset} className="btn-primary">
              Try again
            </button>
            <Link href="/" className="btn-ghost">
              Go home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
