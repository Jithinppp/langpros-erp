"use client";

import { useState } from "react";
import type { ZodObject, ZodType } from "zod";

// Live form validation over a shared zod schema: an error appears as soon as
// a touched field is wrong, clears as you fix it, and the submit gate uses
// the same rules.
export function useFormValidation(
  schema: ZodObject<Record<string, ZodType>>,
  initial: Record<string, string> = {},
) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const checkField = (field: string, value: string, force: boolean) => {
    // A stale client bundle can hand us an undefined schema; skip live
    // validation instead of crashing — the server action still validates.
    const shape = schema?.shape?.[field];
    if (!shape) return;
    const result = shape.safeParse(value);
    setErrors((prev) => {
      const next = { ...prev };
      // Empty untouched fields stay quiet; a required field speaks once
      // touched or at submit.
      if (result.success || (value === "" && !force)) {
        delete next[field];
      } else {
        next[field] = result.error?.issues?.[0]?.message ?? "That value looks wrong.";
      }
      return next;
    });
  };

  const bind = (field: string) => ({
    value: values[field] ?? "",
    onChange: (event: { target: { value: string } }) => {
      const value = event.target.value;
      setValues((prev) => ({ ...prev, [field]: value }));
      checkField(field, value, false);
    },
    onBlur: () => {
      checkField(field, values[field] ?? "", true);
    },
  });

  const setError = (field: string, message: string) =>
    setErrors((prev) => ({ ...prev, [field]: message }));

  const valid = () => {
    if (!schema) return true;
    const result = schema.safeParse(values);
    if (result.success) return true;
    const next: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const field = String(issue.path[0] ?? "");
      if (field && !next[field]) next[field] = issue.message;
    }
    setErrors(next);
    return false;
  };

  // Programmatic set (autofill); clears that field's error on success.
  const set = (field: string, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    checkField(field, value, false);
  };

  return { values, errors, bind, setError, set, valid };
}
