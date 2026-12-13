"use client";

import { useActionState } from "react";
import OrgName from "@/components/org-name";
import { orgName } from "@/lib/org";
import { login, requestPasswordReset } from "../actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);
  const [resetState, resetAction, resetPending] = useActionState(
    requestPasswordReset,
    undefined,
  );

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <OrgName />
        </div>

        <form action={formAction} className="card flex flex-col gap-4 p-7">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              Welcome back
            </h1>
            <p className="muted mt-1">Sign in to manage your inventory.</p>
          </div>

          <label>
            <span className="label">Email</span>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="input"
              placeholder="you@company.com"
            />
          </label>

          <label>
            <span className="label">Password</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="input"
              placeholder="••••••••"
            />
          </label>

          <button
            type="submit"
            disabled={pending}
            className="btn-primary mt-1 w-full"
          >
            {pending ? "Signing in…" : "Sign in"}
          </button>

          {state?.error && (
            <p
              role="alert"
              className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
            >
              {state.error}
            </p>
          )}
        </form>

        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-center text-muted hover:text-ink">
            Forgot your password?
          </summary>
          <form action={resetAction} className="card mt-3 flex flex-col gap-3 p-5">
            <p className="muted text-xs">
              Enter your email and we&apos;ll send a reset link.
            </p>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="input"
              placeholder="you@company.com"
              aria-label="Email"
            />
            <button
              type="submit"
              disabled={resetPending}
              className="btn-ghost"
            >
              {resetPending ? "Sending…" : "Send reset link"}
            </button>
            {resetState?.sent && (
              <p role="status" className="text-xs text-positive">
                If that email has an account, a reset link is on its way.
              </p>
            )}
            {resetState?.error && (
              <p role="alert" className="text-xs text-negative">
                {resetState.error}
              </p>
            )}
          </form>
        </details>

        <p className="mt-6 text-center text-[11px] text-muted">
          © 2026 {orgName}
        </p>
      </div>
    </div>
  );
}
