// Users see generic messages; the real error stays in the server log.
export function logServerError(context: string, error: unknown): void {
  const message =
    error instanceof Error ? error.message : JSON.stringify(error ?? "");
  console.error(`[${context}] ${message}`);
}
