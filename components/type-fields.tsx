"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useActionState } from "react";
import {
  createProjectType,
  updateProjectType,
  type FormState,
} from "@/app/pm/actions";
import { projectTypeFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import FieldError from "@/components/field-error";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import type { ProjectType } from "@/lib/types";
import { Button } from "@/components/ui/button";

// Project type form for both the Add modal and the detail modal's edit mode.
export default function TypeFields({ type }: { type?: ProjectType }) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(type ? updateProjectType : createProjectType, undefined);
  const form = useFormValidation(projectTypeFormSchema, {
    name: type?.name ?? "",
    code: type?.code ?? "",
    description: type?.description ?? "",
  });

  const receipt = `Saved ${form.values.name}`;
  useCloseOnSaved(state, receipt);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!form.valid()) event.preventDefault();
      }}
      className="form-stack"
    >
      {type && <input type="hidden" name="id" value={type.id} />}

      <div className="form-grid">
        <label>
          <span className="label">Name</span>
          <Input {...form.bind("name")} name="name" maxLength={80} placeholder="e.g. Conference" className="input" />
          <FieldError error={form.errors.name} />
        </label>
        <label>
          <span className="label">Code</span>
          <Input
            {...form.bind("code")}
            name="code"
            maxLength={12}
            pattern="[A-Za-z0-9_-]*"
            placeholder="e.g. CONF"
            className="input font-mono"
          />
          <FieldError error={form.errors.code} />
        </label>
      </div>

      <label>
        <span className="label">Description</span>
        <Textarea
          {...form.bind("description")}
          name="description"
          rows={2}
          maxLength={500}
          placeholder="What this type covers"
          className="input"
        />
        <FieldError error={form.errors.description} />
      </label>

      {state?.error && !state.field && (
        <p role="alert" className="text-sm text-negative">{state.error}</p>
      )}

      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={close} className="btn-ghost">
          Cancel
        </Button>
        <Button
          disabled={pending || Object.keys(form.errors).length > 0}
          className="btn-primary"
        >
          {pending ? "Saving…" : type ? "Save type" : "Add type"}
        </Button>
      </div>
    </form>
  );
}
