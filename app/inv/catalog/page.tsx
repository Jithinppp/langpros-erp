import { createServerClient } from "@/lib/supabase/server";
import {
  createCategory,
  deleteCategory,
  createModel,
  updateModel,
  deleteModel,
} from "./actions";
import type { Category, Model } from "@/lib/types";

type CatNode = Category & { children: CatNode[] };

function buildTree(cats: Category[]): CatNode[] {
  const byId = new Map<string, CatNode>();
  cats.forEach((c) => byId.set(c.id, { ...c, children: [] }));
  const roots: CatNode[] = [];
  byId.forEach((node) => {
    if (node.parent_id && byId.has(node.parent_id)) {
      byId.get(node.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

function CatTree({
  nodes,
  selected,
  parent,
  depth = 0,
}: {
  nodes: CatNode[];
  selected?: string;
  parent?: string;
  depth?: number;
}) {
  return (
    <ul className={depth > 0 ? "ml-4 border-l border-slate-200 pl-2" : ""}>
      {nodes.map((n) => (
        <li key={n.id} className="py-0.5">
          <div className="flex items-center gap-2 text-sm">
            <a
              href={`/inv/catalog?category=${n.id}`}
              className={`flex-1 rounded px-1.5 py-1 ${
                selected === n.id
                  ? "bg-brand text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {n.name}{" "}
              {n.code && (
                <span
                  className={`font-mono text-xs ${
                    selected === n.id ? "text-slate-300" : "text-slate-400"
                  }`}
                >
                  {n.code}
                </span>
              )}
            </a>
            <a
              href={`/inv/catalog?parent=${n.id}`}
              className="text-xs text-slate-400 hover:text-slate-700"
              title="Add subcategory"
            >
              +child
            </a>
            <form action={deleteCategory}>
              <input type="hidden" name="id" value={n.id} />
              <button className="text-xs text-red-400 hover:text-red-600">
                del
              </button>
            </form>
          </div>
          {n.children.length > 0 && (
            <CatTree
              nodes={n.children}
              selected={selected}
              parent={parent}
              depth={depth + 1}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    parent?: string;
    edit?: string;
    error?: string;
  }>;
}) {
  const { category, parent, edit, error } = await searchParams;
  const supabase = await createServerClient();

  const { data: categories } = await supabase
    .from("categories")
    .select("*")
    .order("name");
  const tree = buildTree(categories ?? []);

  let models: Model[] = [];
  let editing: Model | null = null;
  if (category) {
    const { data } = await supabase
      .from("models")
      .select("*")
      .eq("category_id", category)
      .order("name");
    models = data ?? [];
  }
  if (edit) {
    const { data } = await supabase.from("models").select("*").eq("id", edit).single();
    editing = data ?? null;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Catalog
      </h1>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Categories</h2>
          <CatTree nodes={tree} selected={category} parent={parent} />

          <form action={createCategory} className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            <p className="text-xs font-medium text-slate-500">
              {parent ? "Add subcategory" : "New category"}
            </p>
            <div className="flex gap-2">
              <input
                name="name"
                placeholder="Name"
                required
                className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
              />
              <input
                name="code"
                placeholder="Code (AUD)"
                className="w-28 rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
              />
            </div>
            <select
              name="parent_id"
              defaultValue={parent ?? ""}
              className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
            >
              <option value="">— top level —</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button className="rounded-xl bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark">
              Add
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            {category ? "Models" : "Select a category"}
          </h2>

          {!category && (
            <p className="text-sm text-slate-500">
              Pick a category on the left to manage its models.
            </p>
          )}

          {category && (
            <>
              <ul className="divide-y divide-slate-100 text-sm">
                {models.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="text-slate-900">
                        {m.name}{" "}
                        {m.make && (
                          <span className="text-slate-400">— {m.make}</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.weight_kg != null && `${m.weight_kg} kg · `}
                        {m.dimensions ?? ""}
                        {m.replacement_cost != null &&
                          ` · $${m.replacement_cost}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`/inv/catalog?category=${category}&edit=${m.id}`}
                        className="text-slate-500 hover:text-brand"
                      >
                        Edit
                      </a>
                      <form action={deleteModel}>
                        <input type="hidden" name="id" value={m.id} />
                        <input type="hidden" name="category_id" value={category} />
                        <button className="text-red-500 hover:text-red-700">
                          Delete
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
                {models.length === 0 && (
                  <li className="py-2 text-slate-500">No models yet.</li>
                )}
              </ul>

              <form
                action={editing ? updateModel : createModel}
                className="mt-4 space-y-2 border-t border-slate-100 pt-4"
              >
                <p className="text-xs font-medium text-slate-500">
                  {editing ? "Edit model" : "New model"}
                </p>
                {editing && <input type="hidden" name="id" value={editing.id} />}
                <input type="hidden" name="category_id" value={category} />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    name="name"
                    placeholder="Model name"
                    required
                    defaultValue={editing?.name ?? ""}
                    className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
                  />
                  <input
                    name="make"
                    placeholder="Make / brand"
                    defaultValue={editing?.make ?? ""}
                    className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
                  />
                  <input
                    name="weight_kg"
                    type="number"
                    step="0.01"
                    placeholder="Weight (kg)"
                    defaultValue={editing?.weight_kg ?? ""}
                    className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
                  />
                  <input
                    name="dimensions"
                    placeholder="Dimensions"
                    defaultValue={editing?.dimensions ?? ""}
                    className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
                  />
                  <input
                    name="replacement_cost"
                    type="number"
                    step="0.01"
                    placeholder="Replacement cost"
                    defaultValue={editing?.replacement_cost ?? ""}
                    className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
                  />
                </div>
                <textarea
                  name="description"
                  placeholder="Description"
                  rows={2}
                  defaultValue={editing?.description ?? ""}
                  className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
                />
                <button className="rounded-xl bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark">
                  {editing ? "Save" : "Add model"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
