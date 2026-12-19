"use client";

import { Input } from "@/components/ui/input";
import { useActionState } from "react";
import {
  updateLocation,
  type LocationFormState,
} from "@/app/inv/locations/actions";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import { Button } from "@/components/ui/button";

export default function LocationNameForm({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    LocationFormState,
    FormData
  >(updateLocation, undefined);
  useCloseOnSaved(state, "Location renamed");

  return (
    <form action={formAction} className="form-stack">
      <input type="hidden" name="id" value={id} />
      <label>
        <span className="label">Name</span>
        <Input
          name="name"
          defaultValue={name}
          required
          maxLength={80}
          className="input"
        />
      </label>
      {state?.error && <p role="alert" className="text-sm text-negative">{state.error}</p>}
      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={close} className="btn-ghost">
          Cancel
        </Button>
        <Button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save name"}
        </Button>
      </div>
    </form>
  );
}
