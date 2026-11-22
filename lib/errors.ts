// Users see generic messages; the real error stays in the server log.
export function logServerError(context: string, error: unknown): void {
  const message =
    error instanceof Error ? error.message : JSON.stringify(error ?? "");
  console.error(`[${context}] ${message}`);
}

// Postgres and PostgREST failures are full of detail the server logs keep.
// These are the ones a user can actually act on.
export function friendlyDbError(error: unknown): string | null {
  const raw =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: unknown }).message ?? "")
      : "";

  // A column the app expects is missing: a migration has not been applied.
  if (/column .* does not exist/i.test(raw) || /could not find the .* column/i.test(raw)) {
    return "The database is missing something this page needs — a pending migration has probably not been applied yet. Run the latest SQL migrations in Supabase and try again.";
  }
  if (/duplicate key value/i.test(raw) || /violates unique constraint/i.test(raw)) {
    return "That already exists — nothing was saved twice.";
  }
  return null;
}
