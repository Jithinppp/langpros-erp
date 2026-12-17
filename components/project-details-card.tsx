"use client";

import { useState, type ReactNode } from "react";
import { CloseIcon, PencilIcon } from "@/components/icons";

// Details and its editor share one card: Edit swaps the summary for the form
// in place, so the form never sits in a separate card below the status.
export default function ProjectDetailsCard({
  canEdit,
  details,
  edit,
}: {
  canEdit: boolean;
  details: ReactNode;
  edit: ReactNode;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="card-title">Details</h2>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditing((open) => !open)}
            aria-label={editing ? "Cancel editing details" : "Edit details"}
            title={editing ? "Cancel editing details" : "Edit details"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
          >
            {editing ? <CloseIcon /> : <PencilIcon />}
          </button>
        )}
      </div>
      {editing ? edit : details}
    </section>
  );
}
