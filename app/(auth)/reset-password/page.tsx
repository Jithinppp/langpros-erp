"use client";

import { useActionState, useEffect, useState } from "react";
import OrgName from "@/components/org-name";
import { createClient } from "@/lib/supabase/client";
import { updatePassword } from "../actions";

// Supabase's recovery link signs the browser in; the browser client picks the
// session out of the URL and stores the cookie the server action reads.
export default function ResetPasswordPage() {
  const [state, formAction, pending] = useActionState(updatePassword, undefined);
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (data.session) setReady(true);
        else setExpired(true);
      });
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <OrgName />
        </div>

        <div className="card p-7">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Set a new password
          </h1>

          {expired ? (
            <p className="muted mt-3 text-sm">
              This reset link is invalid or has expired. Request a new one from
              the sign-in page.
            </p>
          ) : !ready ? (
            <p className="muted mt-3 text-sm">Checking your link…</p>
          ) : (
            <form action={formAction} className="mt-4 flex flex-col gap-4">
              <label>
                <span className="label">New password</span>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="input"
                />
              </label>
              <label>
                <span className="label">Confirm password</span>
                <input
                  name="confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="input"
                />
              </label>
              <button
                type="submit"
                disabled={pending}
                className="btn-primary w-full"
              >
                {pending ? "Saving…" : "Save password"}
              </button>
              {state?.error && (
                <p role="alert" className="text-sm text-negative">
                  {state.error}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
