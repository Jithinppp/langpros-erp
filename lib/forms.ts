import { z } from "zod";

// One schema per form, shared by the live client validation and the server
// actions, so the message you see while typing is the message the server
// would give. Empty strings mean "not filled in".

export const projectFormSchema = z.object({
  event_name: z.string().trim().max(160, "Keep the event name under 160 characters."),
  hall_name: z.string().trim().max(120, "Keep the hall name under 120 characters."),
  address: z.string().trim().max(240, "Keep the address under 240 characters."),
  city: z.string().trim().max(120, "Keep the city under 120 characters."),
  gmap_url: z
    .string()
    .trim()
    .max(500, "That link is too long.")
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Paste a link starting with http."),
  notes: z.string().trim().max(500, "Keep the notes under 500 characters."),
  color: z
    .string()
    .trim()
    .refine((v) => v === "" || /^#[0-9a-fA-F]{6}$/.test(v), "Pick a colour from the swatches."),
});

export const clientFormSchema = z.object({
  name: z.string().trim().min(1, "Give the client a name.").max(120, "Keep the name under 120 characters."),
  contact: z.string().trim().max(120, "Keep the contact under 120 characters."),
  phones: z.string().trim().max(500, "Keep the phone list under 500 characters."),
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

export const venueFormSchema = z.object({
  name: z.string().trim().min(1, "Give the venue a name.").max(120, "Keep the name under 120 characters."),
  address: z.string().trim().max(240, "Keep the address under 240 characters."),
  gmap_url: z
    .string()
    .trim()
    .max(500, "That link is too long.")
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Paste a link starting with http."),
  contact: z.string().trim().max(120, "Keep the contact under 120 characters."),
  phone: z.string().trim().max(60, "Keep the phone under 60 characters."),
  notes: z.string().trim().max(500, "Keep the notes under 500 characters."),
});

export const projectTypeFormSchema = z.object({
  name: z.string().trim().min(1, "Give the type a name.").max(80, "Keep the name under 80 characters."),
  code: z
    .string()
    .trim()
    .min(1, "Types need a short code.")
    .max(12, "Codes are at most 12 characters.")
    .refine((v) => /^[A-Za-z0-9_-]*$/.test(v), "Codes are letters, digits, - or _."),
  description: z.string().trim().max(500, "Keep the description under 500 characters."),
});

export const lineFormSchema = z.object({
  quantity: z.coerce
    .number({ message: "Enter a whole quantity." })
    .int("Quantities are whole numbers.")
    .min(1, "At least 1.")
    .max(10000, "At most 10000 on one line."),
  notes: z.string().trim().max(200, "Keep the line notes under 200 characters."),
});

// The first issue as the compact state the actions return.
export function firstIssue(
  result: z.ZodSafeParseResult<unknown>,
): { field: string; error: string } | null {
  if (result.success || !result.error?.issues?.length) return null;
  const issue = result.error.issues[0];
  return { field: String(issue.path[0] ?? ""), error: issue.message };
}
