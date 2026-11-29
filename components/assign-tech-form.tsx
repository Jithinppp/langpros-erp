"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { pushTechReceipt } from "@/components/receipt";
import { assignTech, type FormState } from "@/app/pm/actions";

// Crew assignment stays on the page: refresh in place, announce the name,
// and keep the scroll where the PM left it.
export default function AssignTechForm({
  projectId,
  techs,
}: {
  projectId: string;
  techs: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    assignTech,
    undefined,
  );
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && !state.error) {
      pushTechReceipt(state.receipt ?? "Technician");
      form.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  if (techs.length === 0) return null;

  return (
    <form
      ref={form}
      action={formAction}
      className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto"
    >
      <input type="hidden" name="project_id" value={projectId} />
      <select
        name="user_id"
        required
        defaultValue=""
        className="input select w-full sm:w-56"
      >
        <option value="">— pick a technician —</option>
        {techs.map((tech) => (
          <option key={tech.id} value={tech.id}>
            {tech.label}
          </option>
        ))}
      </select>
      <button disabled={pending} className="btn-primary shrink-0">
        {pending ? "Assigning…" : "Assign"}
      </button>
      {state?.error && (
        <p className="w-full text-[13px] text-red-600">{state.error}</p>
      )}
    </form>
  );
}
