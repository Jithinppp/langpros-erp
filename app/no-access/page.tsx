import Link from "next/link";

export default function NoAccessPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
      <h1 className="text-xl font-semibold text-slate-900">No access</h1>
      <p className="max-w-sm text-sm text-slate-600">
        Your account doesn&apos;t have access to this area yet. Project manager
        and technician modules are coming soon.
      </p>
      <Link
        href="/login"
        className="text-sm font-medium text-slate-900 underline"
      >
        Back to sign in
      </Link>
    </div>
  );
}
