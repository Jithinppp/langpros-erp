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
  cats.forEach((cat) => byId.set(cat.id, { ...cat, children: [] }));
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
  depth = 0,
}: {
  nodes: CatNode[];
  selected?: string;
  depth?: number;
}) {
  return (
    <ul className={depth > 0 ? "ml-3 border-l border-slate-100 pl-2" : "space-y-1"}>
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="flex items-center gap-1">
            <a
              href={`/inv/catalog?category=${node.id}`}
              className={`flex flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                selected === node.id
                  ? "bg-brand-soft font-medium text-brand"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>{node.name}</span>
              {node.code && (
                <span
                  className={`font-mono text-xs ${
                    selected === node.id ? "text-brand/70" : "text-slate-400"
                  }`}
                >
                  {node.code}
                </span>
              )}
            </a>
            <a
              href={`/inv/catalog?parent=${node.id}`}
              title="Add subcategory"
              className="rounded-lg px-2 py-1 text-sm text-slate-400 transition-colors hover:bg-slate-100 hover:text-ink"
            >
              +
            </a>
            <form action={deleteCategory}>
              <input type="hidden" name="id" value={node.id} />
              <button
                title="Delete category"
                className="rounded-lg px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                ✕
              </button>
            </form>
          </div>
          {node.children.length > 0 && (
            <CatTree nodes={node.children} selected={selected} depth={depth + 1} />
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
    const { data } = await supabase
      .from("models")
      .select("*")
      .eq("id", edit)
      .single();
    editing = data ?? null;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Catalog</h1>
        <p className="muted mt-1">
          Categories, subcategories and the models behind every asset.
        </p>
      </div>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="card-title mb-3">Categories</h2>
          <CatTree nodes={tree} selected={category} />

          <form
            action={createCategory}
            className="mt-5 space-y-3 border-t border-slate-100 pt-5"
          >
            <p className="section-label">
              {parent ? "Add subcategory" : "New category"}
            </p>
            <div className="flex gap-2">
              <input
                name="name"
                placeholder="Name"
                required
                className="input"
              />
              <input
                name="code"
                placeholder="Code (AUD)"
                className="input w-32 shrink-0"
              />
            </div>
            <select
              name="parent_id"
              defaultValue={parent ?? ""}
              className="input"
            >
              <option value="">— top level —</option>
              {categories?.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <button className="btn-primary">Add category</button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title mb-3">
            {category ? "Models" : "Select a category"}
          </h2>

          {!category && (
            <p className="muted py-4">
              Pick a category on the left to manage its models.
            </p>
          )}

          {category && (
            <>
              <ul className="row-divide">
                {models.map((model) => (
                  <li
                    key={model.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {model.name}
                        {model.make && (
                          <span className="font-normal text-slate-400">
                            {" "}
                            — {model.make}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {model.weight_kg != null && `${model.weight_kg} kg · `}
                        {model.dimensions ?? ""}
                        {model.replacement_cost != null &&
                          ` · $${model.replacement_cost}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <a
                        href={`/inv/catalog?category=${category}&edit=${model.id}`}
                        className="text-xs font-medium text-slate-500 hover:text-brand"
                      >
                        Edit
                      </a>
                      <form action={deleteModel}>
                        <input type="hidden" name="id" value={model.id} />
                        <input
                          type="hidden"
                          name="category_id"
                          value={category}
                        />
                        <button className="text-xs font-medium text-slate-400 hover:text-red-600">
                          Delete
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
                {models.length === 0 && (
                  <li className="py-3">
                    <p className="muted">No models yet.</p>
                  </li>
                )}
              </ul>

              <form
                action={editing ? updateModel : createModel}
                className="mt-5 space-y-3 border-t border-slate-100 pt-5"
              >
                <p className="section-label">
                  {editing ? "Edit model" : "New model"}
                </p>
                {editing && (
                  <input type="hidden" name="id" value={editing.id} />
                )}
                <input type="hidden" name="category_id" value={category} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    name="name"
                    placeholder="Model name"
                    required
                    defaultValue={editing?.name ?? ""}
                    className="input"
                  />
                  <input
                    name="make"
                    placeholder="Make / brand"
                    defaultValue={editing?.make ?? ""}
                    className="input"
                  />
                  <input
                    name="weight_kg"
                    type="number"
                    step="0.01"
                    placeholder="Weight (kg)"
                    defaultValue={editing?.weight_kg ?? ""}
                    className="input"
                  />
                  <input
                    name="dimensions"
                    placeholder="Dimensions"
                    defaultValue={editing?.dimensions ?? ""}
                    className="input"
                  />
                  <input
                    name="replacement_cost"
                    type="number"
                    step="0.01"
                    placeholder="Replacement cost"
                    defaultValue={editing?.replacement_cost ?? ""}
                    className="input"
                  />
                </div>
                <textarea
                  name="description"
                  placeholder="Description"
                  rows={2}
                  defaultValue={editing?.description ?? ""}
                  className="input"
                />
                <button className="btn-primary">
                  {editing ? "Save model" : "Add model"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
