"use client";

import { useActionState } from "react";
import OrgName from "@/components/org-name";
import { orgName } from "@/lib/org";
import { login } from "../actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <OrgName />
        </div>

        <form action={formAction} className="card flex flex-col gap-4 p-7">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              Sign in
            </h1>
            <p className="muted mt-1">Use your LangPros account to manage inventory and projects.</p>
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

        <p className="mt-6 text-center text-[11px] text-muted">
          © 2026 {orgName}
        </p>
      </div>
    </div>
  );
}
