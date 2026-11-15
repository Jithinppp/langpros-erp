"use client";

import { useActionState } from "react";
import Logo from "@/components/logo";
import { login } from "../actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>

        <form action={formAction} className="card space-y-4 p-7">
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
            className="btn-primary w-full"
          >
            {pending ? "Signing in…" : "Sign in"}
          </button>

          {state?.error && (
            <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {state.error}
            </p>
          )}
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          © 2026 LangPros
        </p>
      </div>
    </div>
  );
}
