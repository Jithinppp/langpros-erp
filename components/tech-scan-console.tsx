"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  commitTechScan,
  prepareTechScan,
  type TechPendingScan,
  type TechScanOutcome,
} from "@/app/tech/actions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type ExpectedItem = { code: string; name: string };

function pendingCopy(pending: TechPendingScan) {
  if (pending.action === "checked_in") {
    return {
      title: "Confirm check in",
      confirm: "Check in",
      tone: "bg-positive-soft text-positive",
      eyebrow: "Check in",
    };
  }
  return {
    title: "Confirm check out",
    confirm: "Check out",
    tone: "bg-info-soft text-info",
    eyebrow: "Check out",
  };
}

export default function TechScanConsole({
  projectId,
  expected,
}: {
  projectId: string;
  expected: ExpectedItem | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [manual, setManual] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState<TechPendingScan | null>(null);
  const [result, setResult] = useState<TechScanOutcome | null>(null);

  const reset = () => {
    setResult(null);
    setManual("");
    inputRef.current?.focus();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const raw = manual.trim();
    if (!raw || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const prepared = await prepareTechScan(projectId, raw);
      if (!prepared.ok) {
        setResult(prepared.outcome);
        return;
      }
      if (
        expected &&
        prepared.pending.code.trim().toUpperCase() !==
          expected.code.trim().toUpperCase()
      ) {
        setResult({
          ok: false,
          action: "error",
          kind: "unknown",
          code: prepared.pending.code,
          title: "Wrong item scanned",
          message: `This scan is for ${expected.name} (${expected.code}). You scanned ${prepared.pending.title}.`,
        });
        return;
      }
      setManual("");
      setPending(prepared.pending);
    } catch (err) {
      setResult({
        ok: false,
        action: "error",
        kind: "unknown",
        code: raw,
        title: "Scan failed",
        message: err instanceof Error ? err.message : "Could not process that scan.",
      });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!pending || confirming) return;
    setConfirming(true);
    try {
      const outcome = await commitTechScan(projectId, pending);
      setPending(null);
      setResult(outcome);
      if (outcome.ok) {
        setManual("");
        router.refresh();
      }
    } catch (err) {
      setPending(null);
      setResult({
        ok: false,
        action: "error",
        kind: pending.kind,
        code: pending.code,
        title: "Scan failed",
        message: err instanceof Error ? err.message : "Could not process that scan.",
        assetId: pending.assetId,
        caseId: pending.caseId,
        kitId: pending.kitId,
      });
    } finally {
      setConfirming(false);
    }
  };

  const scanNext = () => {
    if (expected) {
      router.push(`/tech/projects/${projectId}`);
    } else {
      reset();
    }
  };

  const copy = pending ? pendingCopy(pending) : null;

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="card-title">Scan gear</h2>
        <p className="muted mt-1 text-sm">
          Scan or type an asset tag, kit or flight-case code. Open checkouts
          check in; planned gear checks out.
        </p>
      </div>

      {expected ? (
        <div className="rounded-[20px] bg-page px-4 py-3">
          <p className="text-[11px] font-medium tracking-[0.08em] text-muted uppercase">
            Scanning item
          </p>
          <p className="mt-1 text-sm font-medium text-ink">{expected.name}</p>
          <p className="mt-0.5 font-mono text-xs font-medium text-brand">
            {expected.code}
          </p>
        </div>
      ) : null}

      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <Input
          ref={inputRef}
          name="tag"
          value={manual}
          onChange={(event) => setManual(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          autoFocus
          placeholder={expected ? `Scan ${expected.code} or type tag` : "Scan or type tag / kit / case code"}
          aria-label="Scan or type an item tag, kit or case code"
          className="min-w-0 flex-1"
        />
        <Button type="submit" className="shrink-0" disabled={busy || !manual.trim()}>
          {busy ? "Checking…" : "Scan"}
        </Button>
      </form>

      {result ? (
        <div
          role="status"
          className={`rounded-[20px] border px-4 py-3 ${
            result.ok
              ? result.action === "checked_in"
                ? "border-positive/15 bg-positive-soft"
                : "border-info/15 bg-info-soft"
              : "border-negative/15 bg-negative-soft"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className={`text-xs font-medium ${
                  result.ok
                    ? result.action === "checked_in"
                      ? "text-positive"
                      : "text-info"
                    : "text-negative"
                }`}
              >
                {result.ok
                  ? result.action === "checked_in"
                    ? "Checked in"
                    : "Checked out"
                  : "Not accepted"}
              </p>
              <p className="mt-0.5 text-sm font-medium text-ink">{result.title}</p>
              {result.code ? (
                <p className="font-mono text-xs text-muted">{result.code}</p>
              ) : null}
              <p className="mt-1 text-sm text-ink">{result.message}</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {result.assetId ? (
                <Link href={`/tech/assets/${result.assetId}`} className="btn-small bg-white">
                  Open asset
                </Link>
              ) : result.kitId ? (
                <Link href="/tech/kits" className="btn-small bg-white">
                  Kits
                </Link>
              ) : null}
              <button
                type="button"
                onClick={result.ok ? scanNext : reset}
                className="btn-small bg-white"
              >
                {result.ok ? "Scan next" : "Scan again"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {pending && copy ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-white p-6 shadow-xl">
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${copy.tone}`}
            >
              {copy.eyebrow}
            </span>
            <h3 className="mt-3 text-lg font-medium text-ink">{copy.title}</h3>
            <div className="mt-2 space-y-1">
              <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">
                {pending.kind === "kit"
                  ? "Kit"
                  : pending.kind === "case"
                    ? "Flight case"
                    : "Asset"}
              </p>
              <p className="text-base font-medium text-ink">{pending.title}</p>
              <p className="font-mono text-xs font-medium text-brand">{pending.code}</p>
              <p className="text-sm text-muted">{pending.detail}</p>
              {pending.members && pending.members.length > 0 ? (
                <div className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-xl bg-page px-3 py-2 text-xs text-ink">
                  {pending.members.map((member, index) => (
                    <p key={`${member}-${index}`} className="truncate">
                      {member}
                    </p>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="mt-5 flex gap-2">
              <Button
                type="button"
                variant="ghost"
                className="flex-1"
                disabled={confirming}
                onClick={() => setPending(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={confirming}
                onClick={() => void confirm()}
              >
                {confirming ? "Working…" : copy.confirm}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
