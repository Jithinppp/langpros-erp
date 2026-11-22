import { z } from "zod";
import { firstIssue } from "./forms";

export const supplierContactsSchema = z.array(
  z.object({
    name: z.string().trim().max(120, "Keep contact names under 120 characters."),
    phone: z.string().trim().max(60, "Keep phone numbers under 60 characters."),
    role: z.string().trim().max(80, "Keep the role under 80 characters."),
  }),
);

export const supplierFormSchema = z.object({
  name: z.string().trim().min(1, "Give the supplier a name.").max(120, "Keep the name under 120 characters."),
  email: z
    .string()
    .trim()
    .max(160, "Keep the email under 160 characters.")
    .refine((v) => v === "" || /@/.test(v), "That email address looks wrong."),
  website: z
    .string()
    .trim()
    .max(240, "Keep the website under 240 characters.")
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Paste a link starting with http."),
  notes: z.string().trim().max(500, "Keep the notes under 500 characters."),
});

// Validate straight from a FormData, returning the first readable issue.
export function firstSupplierIssue(
  formData: FormData,
): { field: string; error: string } | null {
  return firstIssue(
    supplierFormSchema.safeParse({
      name: formData.get("name")?.toString() ?? "",
      email: formData.get("email")?.toString() ?? "",
      website: formData.get("website")?.toString() ?? "",
      notes: formData.get("notes")?.toString() ?? "",
    }),
  );
}

// The contacts rows travel as JSON in one hidden field.
export function parseSupplierContacts(
  raw: FormDataEntryValue | null,
): {
  ok: true;
  contacts: { name: string; phone: string; role: string }[];
} | { ok: false; error: string } {
  if (raw == null || raw === "") return { ok: true, contacts: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(raw));
  } catch {
    return { ok: false, error: "Those contact rows could not be read." };
  }
  const result = supplierContactsSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues[0]?.message ?? "Those contact rows look wrong.",
    };
  }
  return {
    ok: true,
    contacts: result.data.map((row) => ({
      name: row.name.trim(),
      phone: row.phone.trim(),
      role: row.role.trim(),
    })),
  };
}
