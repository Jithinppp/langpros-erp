"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  approveAllGearRequests,
  approveGearRequest,
  approveGearRequests,
  rejectGearRequest,
  type ReviewRequestState,
} from "@/app/pm/gear-request-actions";
import { pushReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type TechRequestItem = {
  id: string;
  label: string;
  quantity: number;
  notes: string | null;
  requester: string;
  createdAt: string;
};

export default function TechGearRequestsPanel({
  projectId,
  requests,
}: {
  projectId: string;
  requests: TechRequestItem[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<TechRequestItem | null>(
    null,
  );
  const [rejectNote, setRejectNote] = useState("");

  const finish = (result: ReviewRequestState) => {
    if (result?.receipt) {
      pushReceipt(result.receipt);
      router.refresh();
    }
    if (result?.error) setError(result.error);
  };

  const approveOne = async (requestId: string) => {
    if (pending) return;
    setPending(requestId);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("request_id", requestId);
      const result = await approveGearRequest(undefined, formData);
      if (!result?.error) {
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(requestId);
          return next;
        });
      }
      finish(result);
    } finally {
      setPending(null);
    }
  };

  const approveSelected = async () => {
    if (pending || selected.size === 0) return;
    setPending("selected");
    setError(null);
    try {
      const formData = new FormData();
      formData.set("project_id", projectId);
      formData.set("request_ids", JSON.stringify([...selected]));
      const result = await approveGearRequests(undefined, formData);
      if (result?.receipt) setSelected(new Set());
      finish(result);
    } finally {
      setPending(null);
    }
  };

  const approveAll = async () => {
    if (pending) return;
    setPending("all");
    setError(null);
    try {
      const formData = new FormData();
      formData.set("project_id", projectId);
      const result = await approveAllGearRequests(undefined, formData);
      if (result?.receipt) setSelected(new Set());
      finish(result);
    } finally {
      setPending(null);
    }
  };

  const reject = async () => {
    if (!rejectTarget || pending) return;
    setPending("reject");
    setError(null);
    try {
      const formData = new FormData();
      formData.set("request_id", rejectTarget.id);
      formData.set("review_note", rejectNote);
      const result = await rejectGearRequest(undefined, formData);
      if (!result?.error) {
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(rejectTarget.id);
          return next;
        });
        setRejectTarget(null);
        setRejectNote("");
      }
      finish(result);
    } finally {
      setPending(null);
    }
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected =
    requests.length > 0 && requests.every((request) => selected.has(request.id));

  return (
    <section id="gear-requests" className="card scroll-mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="card-title">
          Tech gear requests
          <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
            {requests.length}
          </Badge>
        </h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={pending !== null || selected.size === 0}
            onClick={() => void approveSelected()}
          >
            {pending === "selected"
              ? "Approving…"
              : `Approve selected (${selected.size})`}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending !== null}
            onClick={() => void approveAll()}
          >
            {pending === "all" ? "Approving…" : "Approve all"}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-3 text-sm text-negative">
          {error}
        </p>
      )}

      <ul className="row-divide">
        <li className="flex items-center gap-2.5 py-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={allSelected}
            disabled={pending !== null}
            onChange={() => {
              setSelected(
                allSelected
                  ? new Set()
                  : new Set(requests.map((request) => request.id)),
              );
            }}
            aria-label="Select all gear requests"
            className="h-4 w-4 accent-brand"
            ref={(element) => {
              if (element) {
                element.indeterminate =
                  selected.size > 0 && selected.size < requests.length;
              }
            }}
          />
          <span>
            {selected.size > 0
              ? `${selected.size} selected`
              : "Select requests to approve together"}
          </span>
        </li>
        {requests.map((request) => (
          <li
            key={request.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div className="flex min-w-0 items-start gap-3">
              <input
                type="checkbox"
                checked={selected.has(request.id)}
                disabled={pending !== null}
                onChange={() => toggle(request.id)}
                aria-label={`Select request for ${request.label}`}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  {request.label}
                  {request.quantity > 1 ? (
                    <span className="ml-2 font-mono text-xs text-muted">
                      ×{request.quantity}
                    </span>
                  ) : null}
                </p>
                {request.notes && (
                  <p className="mt-0.5 text-xs text-muted">{request.notes}</p>
                )}
                <p className="mt-0.5 text-xs text-muted">
                  Requested by {request.requester} · {request.createdAt}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={pending !== null}
                onClick={() => void approveOne(request.id)}
              >
                {pending === request.id ? "Approving…" : "Approve"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending !== null}
                onClick={() => {
                  setError(null);
                  setRejectNote("");
                  setRejectTarget(request);
                }}
              >
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <AlertDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open && !pending) setRejectTarget(null);
        }}
      >
        <AlertDialogContent className="w-[min(26rem,calc(100vw-2rem))] max-w-none sm:max-w-[26rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Reject {rejectTarget?.label ?? "gear request"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              The technician will see it was rejected and can send a new
              request later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="mt-4 block">
            <span className="label">Reason (optional)</span>
            <Input
              value={rejectNote}
              onChange={(event) => setRejectNote(event.target.value)}
              maxLength={300}
              placeholder="e.g. Not available on these dates"
              className="input"
            />
          </label>
          {error && (
            <p role="alert" className="mt-3 text-[13px] leading-[17px] text-negative">
              {error}
            </p>
          )}
          <AlertDialogFooter className="mt-5">
            <Button
              type="button"
              variant="ghost"
              disabled={pending !== null}
              onClick={() => setRejectTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending !== null}
              onClick={() => void reject()}
            >
              {pending === "reject" ? "Rejecting…" : "Reject request"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
