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

export const clientContactsSchema = z.array(
  z.object({
    name: z.string().trim().max(120, "Keep contact names under 120 characters."),
    phone: z.string().trim().max(60, "Keep phone numbers under 60 characters."),
  }),
);

export const clientFormSchema = z.object({
  name: z.string().trim().min(1, "Give the client a name.").max(120, "Keep the name under 120 characters."),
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

// The contacts rows travel as JSON in one hidden field.
export function parseContacts(raw: FormDataEntryValue | null): {
  ok: true;
  contacts: { name: string; phone: string }[];
} | { ok: false; error: string } {
  if (raw == null || raw === "") return { ok: true, contacts: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(raw));
  } catch {
    return { ok: false, error: "Those contact rows could not be read." };
  }
  const result = clientContactsSchema.safeParse(parsed);
  if (!result.success) {
    return { ok: false, error: result.error.issues[0]?.message ?? "Those contact rows look wrong." };
  }
  return {
    ok: true,
    contacts: result.data.map((row) => ({
      name: row.name.trim(),
      phone: row.phone.trim(),
    })),
  };
}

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

export const subrentFormSchema = z.object({
  model_id: z.string().optional(),
  quantity: z.coerce.number().int().min(1, "At least 1.").max(100000, "At most 100000."),
  rental_rate: z.coerce.number().min(0, "Rate can't be negative.").max(1000000, "That rate is too high.").optional().nullable(),
  supplier_id: z.string().optional().nullable(),
  industry_details: z.string().trim().max(1000, "Keep industry details under 1000 characters.").optional().nullable(),
  status: z.enum(["active", "depleted", "returned"]),
});

// The first issue as the compact state the actions return.
export function firstIssue(
  result: z.ZodSafeParseResult<unknown>,
): { field: string; error: string } | null {
  if (result.success || !result.error?.issues?.length) return null;
  const issue = result.error.issues[0];
  return { field: String(issue.path[0] ?? ""), error: issue.message };
}
