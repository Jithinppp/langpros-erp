import { z } from "zod";
import { firstIssue } from "./forms";

export const supplierFormSchema = z.object({
  name: z.string().trim().min(1, "Give the supplier a name.").max(120, "Keep the name under 120 characters."),
  contact: z.string().trim().max(120, "Keep the contact under 120 characters."),
  phone: z.string().trim().max(60, "Keep the phone under 60 characters."),
  email: z
    .string()
    .trim()
    .max(160, "Keep the email under 160 characters.")
    .refine((v) => v === "" || /@/.test(v), "That email address looks wrong."),
  notes: z.string().trim().max(500, "Keep the notes under 500 characters."),
});

// Validate straight from a FormData, returning the first readable issue.
export function firstSupplierIssue(
  formData: FormData,
): { field: string; error: string } | null {
  return firstIssue(
    supplierFormSchema.safeParse({
      name: formData.get("name")?.toString() ?? "",
      contact: formData.get("contact")?.toString() ?? "",
      phone: formData.get("phone")?.toString() ?? "",
      email: formData.get("email")?.toString() ?? "",
      notes: formData.get("notes")?.toString() ?? "",
    }),
  );
}
