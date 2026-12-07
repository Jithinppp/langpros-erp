import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import Link from "next/link";
import {
  createCategory,
  deleteCategory,
  createModel,
  deleteModel,
} from "./actions";
import type { Category, Model } from "@/lib/types";
import { formatMoney } from "@/lib/locale";
import ConfirmAction from "@/components/confirm-action";
import ModelEditor from "@/components/model-editor";
import ModelFields from "@/components/model-fields";
import { TrashIcon } from "@/components/icons";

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

function containsSelected(node: CatNode, selected?: string): boolean {
  if (!selected) return false;
  if (node.id === selected) return true;
  return node.children.some((child) => containsSelected(child, selected));
}

async function CatTree({
  nodes,
  selected,
  depth = 0,
}: {
  nodes: CatNode[];
  selected?: string;
  depth?: number;
}) {
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  return (
    <ul className={depth > 0 ? "ml-3 border-l border-line pl-2" : "space-y-1"}>
      {nodes.map((node) => {
        const hasChildren = node.children.length > 0;
        const isOpen = hasChildren && containsSelected(node, selected);
        return (
          <li key={node.id}>
            {hasChildren ? (
              <details open={isOpen} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-soft [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-muted transition-transform group-open:rotate-90">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                    >
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </span>
                  <Link
                    scroll={false}
                    href={areaLink(`/inv/catalog?category=${node.id}`)}
                    className={`flex flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1 text-sm transition-colors ${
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
                  </Link>
                  <Link
                    scroll={false}
                    href={areaLink(`/inv/catalog?parent=${node.id}`)}
                    title="Add subcategory"
                    className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:bg-soft hover:text-ink"
                  >
                    +
                  </Link>
                  <ConfirmAction
                    action={deleteCategory}
                    toast="removed"
                    hidden={{ id: node.id }}
                    trigger={<TrashIcon />}
                    triggerClassName="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                    triggerLabel="Delete category"
                    title={`Delete ${node.name}?`}
                    description="Deletes the category. Subcategories, models or assets using it must be moved or deleted first."
                  />
                </summary>
                <CatTree nodes={node.children} selected={selected} depth={depth + 1} />
              </details>
            ) : (
              <div className="flex items-center gap-1">
                <span className="inline-flex h-4 w-4 shrink-0" />
                <Link
                  scroll={false}
                  href={areaLink(`/inv/catalog?category=${node.id}`)}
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
                </Link>
                <Link
                  scroll={false}
                  href={areaLink(`/inv/catalog?parent=${node.id}`)}
                  title="Add subcategory"
                  className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:bg-soft hover:text-ink"
                >
                  +
                </Link>
                <ConfirmAction
                  action={deleteCategory}
                  toast="removed"
                  hidden={{ id: node.id }}
                  trigger={<TrashIcon />}
                  triggerClassName="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                  triggerLabel="Delete category"
                  title={`Delete ${node.name}?`}
                  description="Removes the category and its subcategories. Models or assets still using it must be moved or deleted first."
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    parent?: string;
  }>;
}) {
  const { category: categoryParam, parent } = await searchParams;
  const supabase = await createServerClient();

  const { data: categories } = await fetchAllRows<Category>((from, to) =>
    supabase
      .from("categories")
      .select("*")
      .order("sort_order")
      .order("name")
      .order("id")
      .range(from, to),
  );
  const tree = buildTree(categories);
  // Ignore an id that no longer exists (e.g. the category was just deleted).
  const category = categories.some((cat) => cat.id === categoryParam)
    ? categoryParam
    : undefined;
  const categoryName =
    categories.find((cat) => cat.id === category)?.name ?? "this category";

  let models: Model[] = [];
  if (category) {
    const { data } = await fetchAllRows<Model>((from, to) =>
      supabase
        .from("models")
        .select("*")
        .eq("category_id", category)
        .order("name")
        .order("id")
        .range(from, to),
    );
    models = data;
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
                maxLength={80}
                className="input"
              />
              <input
                name="code"
                placeholder="Code (AUD)"
                maxLength={12}
                pattern="[A-Za-z0-9_-]*"
                className="input w-32 shrink-0"
              />
            </div>
            <label>
              <span className="label">Parent</span>
              <select
                name="parent_id"
                defaultValue={parent ?? ""}
                className="input select"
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
          <h2 className="card-title mb-3">New model</h2>

          {!category ? (
            <p className="muted py-4">
              Pick a category on the left to add a model to it.
            </p>
          ) : (
            <form action={createModel} className="form-stack">
              <p className="section-label">Adding to {categoryName}</p>
              <input type="hidden" name="category_id" value={category} />
              <ModelFields model={null} layout="stack" />
              <div className="form-actions">
                <button className="btn-primary">Add model</button>
              </div>
            </form>
          )}
        </section>
      </div>

      {category && (
        <section className="card">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="card-title">Models in {categoryName}</h2>
            <span className="badge bg-page text-muted">{models.length}</span>
          </div>

          {models.length === 0 ? (
            <p className="muted py-2">No models in this category yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-line bg-page">
                  <tr>
                    <th className="th">Model</th>
                    <th className="th">Make</th>
                    <th className="th">Weight</th>
                    <th className="th">Dimensions</th>
                    <th className="th">Replacement cost</th>
                    <th className="th" />
                  </tr>
                </thead>
                <tbody className="row-divide">
                  {models.map((model) => (
                    <tr
                      key={model.id}
                      className="transition-colors hover:bg-soft/70"
                    >
                      <td className="td font-medium text-ink">
                        {model.name}
                        {model.is_numbered && (
                          <span className="badge ml-2 bg-page text-muted">
                            numbered
                          </span>
                        )}
                      </td>
                      <td className="td">{model.make ?? "—"}</td>
                      <td className="td">
                        {model.weight_kg != null ? `${model.weight_kg} kg` : "—"}
                      </td>
                      <td className="td">{model.dimensions ?? "—"}</td>
                      <td className="td">
                        {formatMoney(model.replacement_cost)}
                      </td>
                      <td className="td text-right whitespace-nowrap">
                        <ModelEditor model={model} categoryId={category} />
                        <ConfirmAction
                          action={deleteModel}
                          toast="removed"
                          hidden={{ id: model.id, category_id: category }}
                          trigger={
                            <TrashIcon />
                          }
                          triggerClassName="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                          triggerLabel="Delete model"
                          title={`Delete ${model.name ?? "this model"}?`}
                          description="Removes the model from the catalog. Assets still assigned to it block the delete."
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

    </div>
  );
}
