"use client";

import { Input } from "@/components/ui/input";
import { useActionState } from "react";
import OrgName from "@/components/org-name";
import { orgName } from "@/lib/org";
import { login } from "../actions";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="glow-backdrop pointer-events-none absolute inset-0"
      />
      <div className="relative w-full max-w-sm">
        <div className="mb-7 flex justify-center">
          <OrgName />
        </div>

        <form action={formAction} className="card flex flex-col gap-4 p-7">
          <div>
            <h1 className="text-[32px] leading-10 text-ink" style={{ fontWeight: 320 }}>
              Welcome back
            </h1>
            <p className="mt-1 text-[15px] leading-6 text-muted">
              Sign in to manage your inventory.
            </p>
          </div>

          <label>
            <span className="label">Email</span>
            <Input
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
            <Input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="input"
              placeholder="••••••••"
            />
          </label>

          <Button
            type="submit"
            disabled={pending}
            className="btn-primary mt-1 min-h-11 w-full"
          >
            {pending ? "Signing in…" : "Sign in"}
          </Button>

          {state?.error && (
            <p
              role="alert"
              className="rounded-[20px] bg-negative-soft px-4 py-3 text-sm text-negative"
            >
              {state.error}
            </p>
          )}
        </form>

        <p className="mt-6 text-center text-[13px] leading-[17px] text-quiet">
          © 2026 {orgName}
        </p>
      </div>
    </div>
  );
}
