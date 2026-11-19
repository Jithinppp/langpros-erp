// Catalog-derived code prefixes. Pure and unit-tested; the number that follows
// is appended by generateAssetTag (lib/assets.ts).

export type CodeNode = {
  id: string;
  parent_id: string | null;
  code: string | null;
};

// Longest prefix that still leaves room for "-00001" in a 26-byte QR label.
export const MAX_PREFIX_LENGTH = 20;

// Walks the category up to its root and joins every code, root first, then the
// model code: AUD + MIC + SM58 => "AUD-MIC-SM58". Null when any code on the
// path is missing, when the trail is broken, or when the result would not fit
// on a sticker — callers turn that into a "give it a code in Catalog" message.
export function codePrefix(
  nodes: CodeNode[],
  categoryId: string,
  modelCode: string | null,
): string | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const codes: string[] = [];
  const seen = new Set<string>();

  let current = byId.get(categoryId);
  while (current) {
    if (seen.has(current.id)) return null;
    seen.add(current.id);
    if (!current.code) return null;
    codes.push(current.code.trim().toUpperCase());
    if (!current.parent_id) break;
    current = byId.get(current.parent_id);
  }

  if (!current || codes.length === 0) return null;

  const model = (modelCode ?? "").trim().toUpperCase();
  if (!model) return null;

  const prefix = [...codes.reverse(), model].join("-");
  return prefix.length > MAX_PREFIX_LENGTH ? null : prefix;
}
