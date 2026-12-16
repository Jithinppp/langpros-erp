// Exact asset search: the query must appear as whole tokens, so "CCU"
// matches "Bosch CCU" and "CCU-2" but not "CCU2".
export function matchesExact(text: string, query: string): boolean {
  const needle = query.trim();
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`,
    "iu",
  ).test(text);
}
