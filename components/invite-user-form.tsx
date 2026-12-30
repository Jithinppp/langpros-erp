"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { inviteUser, type InviteUserState } from "@/app/admin/users/actions";
import { useEntityModal } from "@/components/entity-modal";
import SelectMenu from "@/components/select-menu";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, ROLES } from "@/lib/roles";

export default function InviteUserForm() {
  const { close, done } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    InviteUserState,
    FormData
  >(inviteUser, undefined);
  const handled = useRef<InviteUserState>(undefined);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (state && !state.error && !state.setupUrl && handled.current !== state) {
      handled.current = state;
      done(state.receipt ?? "Invite sent");
    }
  }, [state, done]);

  const copyLink = async () => {
    if (!state?.setupUrl) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(state.setupUrl);
      setCopied(true);
    } catch {
      setCopyError("Could not copy automatically. Select the link and copy it.");
    }
  };

  if (state?.setupUrl) {
    return (
      <div className="space-y-4">
        <div className="space-y-3 rounded-xl border border-line bg-page p-4">
          <div>
            <p className="text-sm font-medium text-ink">Invite link ready</p>
            <p className="mt-1 text-sm text-muted">
              Email delivery was not available. Send this setup link to{" "}
              <span className="font-medium text-ink">{state.email}</span> so
              they can set their password and sign in.
            </p>
          </div>
          <Input
            readOnly
            value={state.setupUrl}
            aria-label="Setup link"
            className="font-mono text-xs"
            onFocus={(event) => event.currentTarget.select()}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" onClick={() => void copyLink()}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button type="button" variant="ghost" onClick={close}>
              Close
            </Button>
          </div>
          {copyError && (
            <p role="alert" className="text-xs text-negative">
              {copyError}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="form-stack">
      <label>
        <span className="label">Full name</span>
        <Input
          name="full_name"
          maxLength={120}
          required
          autoComplete="off"
          placeholder="e.g. Sara Ahmed"
          className="input"
        />
      </label>

      <label>
        <span className="label">Email</span>
        <Input
          name="email"
          type="email"
          required
          autoComplete="off"
          placeholder="name@company.com"
          className="input"
        />
      </label>

      <div>
        <span className="label">Role</span>
        <SelectMenu
          name="role"
          defaultValue="TECH"
          ariaLabel="Role"
          options={ROLES.map((role) => ({
            value: role,
            label: ROLE_LABELS[role],
          }))}
          className="w-full"
        />
      </div>

      {state?.error && (
        <p role="alert" className="rounded-[20px] bg-negative-soft px-4 py-3 text-sm text-negative">
          {state.error}
        </p>
      )}

      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={close}>
          Cancel
        </Button>
        <Button disabled={pending}>
          {pending ? "Sending…" : "Send invite"}
        </Button>
      </div>
    </form>
  );
}
