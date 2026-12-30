"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateUserRole } from "@/app/admin/users/actions";
import { pushReceipt } from "@/components/receipt";
import SelectMenu from "@/components/select-menu";
import { isRole, ROLE_LABELS, ROLES } from "@/lib/roles";
import type { Role } from "@/lib/types";

export default function AdminUserRole({
  userId,
  role,
  disabled = false,
}: {
  userId: string;
  role: Role;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState<Role>(role);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (next: string) => {
    if (next === current || !isRole(next)) return;
    setError(null);
    const previous = current;
    setCurrent(next);
    startTransition(async () => {
      const result = await updateUserRole(userId, next);
      if (result?.error) {
        setCurrent(previous);
        setError(result.error);
        return;
      }
      pushReceipt(result?.receipt ?? "Role updated");
      router.refresh();
    });
  };

  return (
    <div>
      <SelectMenu
        value={current}
        onChange={(event) => change(event.target.value)}
        options={ROLES.map((item) => ({
          value: item,
          label: ROLE_LABELS[item],
        }))}
        disabled={disabled || pending}
        ariaLabel="Role"
        className="w-44"
      />
      {pending && <p className="mt-1 text-xs text-muted">Saving…</p>}
      {error && (
        <p role="alert" className="mt-1 max-w-44 text-xs text-negative">
          {error}
        </p>
      )}
    </div>
  );
}
