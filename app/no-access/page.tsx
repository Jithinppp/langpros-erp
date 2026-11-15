import Link from "next/link";
import OrgName from "@/components/org-name";

export default function NoAccessPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <OrgName />
        </div>

        <div className="card text-center">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            No access
          </h1>
          <p className="muted mt-2">
            Your account doesn&apos;t have access to this area yet. Project
            manager and technician modules are coming soon.
          </p>
          <Link href="/login" className="btn-primary mt-6">
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
