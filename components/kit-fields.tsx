"use client";

import { useActionState } from "react";
import { createKit, type KitFormState } from "@/app/inv/kits/actions";
import { useEntityModal } from "@/components/entity-modal";
import SelectMenu from "@/components/select-menu";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// Creating a kit asks for its category and name only. Assets are added from
// the kit's detail page after creation.
export default function KitFields({
  categories,
}: {
  categories: { id: string; path: string }[];
}) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    KitFormState,
    FormData
  >(createKit, undefined);

  return (
    <form action={formAction} className="form-stack">
      <div>
        <span className="label">Category</span>
        <SelectMenu
          name="category_id"
          ariaLabel="Category"
          options={[
            { value: "", label: "Select a category…" },
            ...categories.map((category) => ({
              value: category.id,
              label: category.path,
            })),
          ]}
        />
        {state?.field === "category_id" && (
          <p role="alert" className="mt-1 text-xs text-negative">
            {state.error}
          </p>
        )}
      </div>

      <label>
        <span className="label">Name</span>
        <Input
          name="name"
          maxLength={120}
          placeholder="e.g. CCU2 + Expander + IR transmitter"
          required
          className="input"
        />
        {state?.field === "name" && (
          <p role="alert" className="mt-1 text-xs text-negative">
            {state.error}
          </p>
        )}
      </label>

      {state?.error && !state.field && (
        <p role="alert" className="text-sm text-negative">
          {state.error}
        </p>
      )}

      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={close}>
          Cancel
        </Button>
        <Button disabled={pending}>
          {pending ? "Creating…" : "Create kit"}
        </Button>
      </div>
    </form>
  );
}
