"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  importAssets,
  type ImportResult,
} from "@/app/inv/assets/import-actions";
import { toCsv } from "@/lib/csv";
import { useAreaHref } from "@/components/use-area-href";
import { Button } from "@/components/ui/button";

export default function AssetCsv({ action }: { action?: ReactNode }) {
  const areaLink = useAreaHref();
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    ImportResult | undefined,
    FormData
  >(importAssets, undefined);
  const input = useRef<HTMLInputElement>(null);

  // The import stays on the page; refresh it so the new rows appear.
  useEffect(() => {
    if (state && (state.created > 0 || state.updated > 0)) router.refresh();
  }, [state, router]);

  const downloadErrors = () => {
    if (!state?.errors.length) return;
    const csv = toCsv([
      ["row", "error"],
      ...state.errors.map((error) => {
        const match = error.match(/^row (\d+):\s*(.*)$/);
        return match ? [match[1], match[2]] : ["", error];
      }),
    ]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "import-errors.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {/* Route handlers stream a download; Link would client-navigate. */}
          <Link href={areaLink("/inv/assets/archived")} className="btn-ghost">
            Archived
          </Link>
          <a href={areaLink("/inv/assets/export?template=1")} className="btn-ghost">
            Template
          </a>
          <a href={areaLink("/inv/assets/export")} className="btn-ghost">
            Export CSV
          </a>
          <form action={formAction}>
            <input
              ref={input}
              type="file"
              name="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const input = event.currentTarget;
                if (!input.files?.length) return;
                input.form?.requestSubmit();
                // Clear so fixing the CSV and picking the same filename fires
                // change again (the re-import path the error panel implies).
                input.value = "";
              }}
            />
            <Button
              type="button"
              onClick={() => input.current?.click()}
              className="btn-primary"
              disabled={pending}
            >
              {pending ? "Importing…" : "Import CSV"}
            </Button>
          </form>
        </div>
        {action}
      </div>

      {state && (
        <div className="card space-y-3">
          <p className="text-sm text-ink">
            {state.created} created · {state.updated} updated ·{" "}
            {state.failed} failed
          </p>
          {state.errors.length > 0 && (
            <>
              <ul className="max-h-48 overflow-y-auto rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative">
                {state.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
              <Button variant="secondary"
                type="button"
                onClick={downloadErrors}
                className="btn-ghost"
              >
                Download errors CSV
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
