// Tag-prefix suggestions for a category. The prefix becomes the first part of
// an asset tag (AUD-00042), so it is short, uppercase and unique.
export function suggestCategoryCodes(
  name: string,
  taken: Iterable<string>,
): string[] {
  const words = name
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return [];

  // One word: its first three letters. Several: their initials.
  const base =
    words.length === 1
      ? words[0].slice(0, 3).toUpperCase()
      : words
          .map((word) => word[0])
          .join("")
          .slice(0, 4)
          .toUpperCase();

  const used = new Set([...taken].map((code) => code.trim().toUpperCase()));
  const out: string[] = [];
  for (let n = 1; out.length < 3 && n < 100; n += 1) {
    const candidate = n === 1 ? base : `${base}${n}`.slice(0, 12);
    if (!used.has(candidate)) out.push(candidate);
  }
  return out;
}
