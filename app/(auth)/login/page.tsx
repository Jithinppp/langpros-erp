"use client";

import { useActionState } from "react";
import { ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { login } from "../actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden="true" className="glow-backdrop pointer-events-none absolute inset-0" />
      <div className="relative w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-lime text-ink-black">
            <ShieldCheck className="size-8" />
          </div>
          <div className="space-y-2 text-center">
            <h1 className="text-[32px] leading-[38px] font-semibold text-ink">Welcome Back</h1>
            <p className="text-[14px] leading-[20px] text-muted">
              Log in to your account to continue.
            </p>
          </div>
        </div>

        <form action={formAction} className="card space-y-5 p-6">
          <div className="space-y-2">
            <label htmlFor="email" className="block text-[14px] leading-[18px] font-semibold text-ink">
              Email
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter your email"
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-[14px] leading-[18px] font-semibold text-ink">
              Password
            </label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              className="w-full"
            />
            <div className="flex justify-end">
              <a
                href="/reset-password"
                className="text-[12px] leading-[16px] font-semibold text-ink underline decoration-lime-border"
              >
                Forgot Password?
              </a>
            </div>
          </div>

          <Button
            type="submit"
            disabled={pending}
            className="h-12 w-full"
          >
            {pending ? "Signing in…" : "Sign In"}
          </Button>

          {state?.error && (
            <p role="alert" className="rounded-2xl bg-negative-soft px-4 py-3 text-sm text-negative">
              {state.error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
