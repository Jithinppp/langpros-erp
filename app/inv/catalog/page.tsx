import { createServerClient } from "@/lib/supabase/server";
import {
  createCategory,
  deleteCategory,
  createModel,
  updateModel,
  deleteModel,
} from "./actions";
import type { Category, Model } from "@/lib/types";
import ConfirmAction from "@/components/confirm-action";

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
    <ul className={depth > 0 ? "ml-3 border-l border-line pl-2" : "space-y-1"}>
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="flex items-center gap-1">
            <a
              href={`/inv/catalog?category=${node.id}`}
              className={`flex flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                selected === node.id
                  ? "bg-brand-soft font-medium text-brand"
                  : "text-ink hover:bg-soft"
              }`}
            >
              <span>{node.name}</span>
              {node.code && (
                <span
                  className={`font-mono text-xs ${
                    selected === node.id ? "text-brand/70" : "text-muted"
                  }`}
                >
                  {node.code}
                </span>
              )}
            </a>
            <a
              href={`/inv/catalog?parent=${node.id}`}
              title="Add subcategory"
              className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:bg-soft hover:text-ink"
            >
              +
            </a>
            <ConfirmAction
              action={deleteCategory}
              hidden={{ id: node.id }}
              trigger="✕"
              triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
              triggerLabel="Delete category"
              title={`Delete ${node.name}?`}
              description="Removes the category and its subcategories. Models or assets still using it must be moved or deleted first."
            />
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
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="card-title mb-3">Categories</h2>
          <CatTree nodes={tree} selected={category} />

          <form
            action={createCategory}
            className="form-section mt-5"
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
            <label>
              <span className="label">Parent</span>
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
            </label>
            <div className="form-actions">
              <button className="btn-primary">Add category</button>
            </div>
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
                          <span className="font-normal text-muted">
                            {" "}
                            — {model.make}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {model.weight_kg != null && `${model.weight_kg} kg · `}
                        {model.dimensions ?? ""}
                        {model.replacement_cost != null &&
                          ` · $${model.replacement_cost}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <a
                        href={`/inv/catalog?category=${category}&edit=${model.id}`}
                        className="text-xs font-medium text-muted hover:text-brand"
                      >
                        Edit
                      </a>
                      <ConfirmAction
                        action={deleteModel}
                        hidden={{ id: model.id, category_id: category }}
                        trigger="Delete"
                        triggerClassName="text-xs font-medium text-muted hover:text-red-600"
                        title={`Delete ${model.name ?? "this model"}?`}
                        description="Removes the model from the catalog. Assets still assigned to it block the delete."
                      />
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
                className="form-section mt-5"
              >
                <p className="section-label">
                  {editing ? "Edit model" : "New model"}
                </p>
                {editing && (
                  <input type="hidden" name="id" value={editing.id} />
                )}
                <input type="hidden" name="category_id" value={category} />
                <div className="form-grid">
                  <label>
                    <span className="label">Name</span>
                    <input
                      name="name"
                      placeholder="e.g. FX6"
                      required
                      defaultValue={editing?.name ?? ""}
                      className="input"
                    />
                  </label>
                  <label>
                    <span className="label">Make</span>
                    <input
                      name="make"
                      placeholder="e.g. Sony"
                      defaultValue={editing?.make ?? ""}
                      className="input"
                    />
                  </label>
                  <label>
                    <span className="label">Weight (kg)</span>
                    <input
                      name="weight_kg"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      defaultValue={editing?.weight_kg ?? ""}
                      className="input"
                    />
                  </label>
                  <label>
                    <span className="label">Dimensions</span>
                    <input
                      name="dimensions"
                      placeholder="e.g. 130 x 200 x 220"
                      defaultValue={editing?.dimensions ?? ""}
                      className="input"
                    />
                  </label>
                  <label>
                    <span className="label">Replacement cost</span>
                    <input
                      name="replacement_cost"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      defaultValue={editing?.replacement_cost ?? ""}
                      className="input"
                    />
                  </label>
                </div>
                <label>
                  <span className="label">Description</span>
                  <textarea
                    name="description"
                    placeholder="Notes about this model"
                    rows={2}
                    defaultValue={editing?.description ?? ""}
                    className="input"
                  />
                </label>
                <div className="form-actions">
                  <button className="btn-primary">
                    {editing ? "Save model" : "Add model"}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
