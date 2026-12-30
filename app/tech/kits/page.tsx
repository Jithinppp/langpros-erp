import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import DetailEditModal from "@/components/entity-modal";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type KitRow = {
  id: string;
  code: string;
  name: string;
  categories: { name: string | null } | null;
};
type KitItemRow = {
  kit_id: string;
  assets: { asset_tag: string | null; name: string | null } | null;
};

// Kits, read-only: a kit is a container of serialized assets; the tech sees
// what is inside before moving gear.
export default async function TechKitsPage() {
  const supabase = await createServerClient();
  const [{ data: kits }, { data: items }] = await Promise.all([
    fetchAllRows<KitRow>((from, to) =>
      supabase
        .from("kits")
        .select("id, code, name, categories(name)")
        .is("deleted_at", null)
        .order("name")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<KitItemRow>((from, to) =>
      supabase
        .from("kit_items")
        .select("kit_id, assets(asset_tag, name)")
        .order("kit_id")
        .order("asset_id")
        .range(from, to),
    ),
  ]);

  const byKit = new Map<string, string[]>();
  for (const row of items) {
    if (!row.assets) continue;
    const label =
      [row.assets.asset_tag, row.assets.name].filter(Boolean).join(" · ") ||
      "Asset";
    const list = byKit.get(row.kit_id) ?? [];
    list.push(label);
    byKit.set(row.kit_id, list);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Kits</h1>
        <p className="muted mt-1">
          {kits.length} {kits.length === 1 ? "kit" : "kits"} · reusable
          containers of serialized assets · read-only
        </p>
      </div>

      {kits.length === 0 ? (
        <div className="card">
          <p className="muted">No kits yet.</p>
        </div>
      ) : (
        <section className="card">
          <Table className="w-full min-w-[520px] text-sm">
            <TableHeader>
              <TableRow>
                <TableHead className="th">Kit</TableHead>
                <TableHead className="th">Category</TableHead>
                <TableHead className="th">Assets</TableHead>
                <TableHead className="th">Count</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {kits.map((kit) => {
                const contents = byKit.get(kit.id) ?? [];
                return (
                  <TableRow key={kit.id} className="relative">
                    <TableCell className="td font-medium text-ink">
                      <DetailEditModal
                        wrapperClassName="contents"
                        buttonClassName="row-link"
                        title={kit.name}
                        trigger={<span className="sr-only">Open {kit.name}</span>}
                        detail={
                          <div className="space-y-4">
                            <div>
                              <p className="font-mono text-xs font-medium text-brand">
                                {kit.code}
                              </p>
                              <div className="mt-2 flex items-center gap-2 text-xs font-medium text-muted">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M12 3.5 20.5 8 12 12.5 3.5 8 12 3.5Z" /><path d="m3.5 12 8.5 4.5 8.5-4.5" /><path d="m3.5 16 8.5 4.5 8.5-4.5" /></svg>
                                Assets inside ({contents.length})
                              </div>
                              {contents.length === 0 ? (
                                <p className="muted mt-1 text-sm">
                                  Empty kit.
                                </p>
                              ) : (
                                <ul className="mt-1 space-y-1">
                                  {contents.map((label) => (
                                    <li key={label} className="text-sm text-ink">
                                      {label}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        }
                      />
                      <span className="block truncate">{kit.name}</span>
                      <span className="mt-0.5 block font-mono text-xs text-muted">
                        {kit.code}
                      </span>
                    </TableCell>
                    <TableCell className="td text-muted">
                      {kit.categories?.name ?? "—"}
                    </TableCell>
                    <TableCell className="td text-muted">
                      {contents.length === 0
                        ? "—"
                        : contents.slice(0, 3).join(", ") +
                          (contents.length > 3 ? ` +${contents.length - 3}` : "")}
                    </TableCell>
                    <TableCell className="td">{contents.length}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
