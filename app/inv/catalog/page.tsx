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
import CategoryEditor from "@/components/category-editor";
import CategoryFields from "@/components/category-fields";
import { categoryOptions } from "@/lib/categories";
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
  codes,
  depth = 0,
}: {
  nodes: CatNode[];
  selected?: string;
  codes: string[];
  depth?: number;
}) {
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);

  // One row layout for both branches, so the chevron column, the label and the
  // add/delete buttons line up across every row and nesting level.
  const rowClass =
    "flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-soft";

  return (
    <ul className={depth > 0 ? "ml-3 border-l border-line pl-2" : "space-y-1"}>
      {nodes.map((node) => {
        const hasChildren = node.children.length > 0;
        const isOpen = hasChildren && containsSelected(node, selected);
        const active = selected === node.id;

        const chevron = (
          <span
            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center ${
              hasChildren
                ? "text-muted transition-transform group-open:rotate-90"
                : ""
            }`}
          >
            {hasChildren && (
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
            )}
          </span>
        );

        const label = (
          <Link
            scroll={false}
            href={areaLink(`/inv/catalog?category=${node.id}`)}
            className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-2 py-1 text-sm transition-colors ${
              active ? "bg-brand-soft font-medium text-brand" : "text-ink"
            }`}
          >
            <span className="truncate">{node.name}</span>
            {node.code && (
              <span
                className={`shrink-0 font-mono text-xs ${
                  active ? "text-brand" : "text-muted"
                }`}
              >
                {node.code}
              </span>
            )}
          </Link>
        );

        const actions = (
          <span className="flex shrink-0 items-center gap-0.5">
            <Link
              scroll={false}
              href={areaLink(`/inv/catalog?parent=${node.id}`)}
              title="Add subcategory"
              aria-label={`Add subcategory to ${node.name}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-ink"
            >
              +
            </Link>
            <CategoryEditor
              category={{ id: node.id, name: node.name, code: node.code }}
              codes={codes}
            />
            <ConfirmAction
              action={deleteCategory}
              toast="removed"
              hidden={{ id: node.id }}
              trigger={<TrashIcon />}
              triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
              triggerLabel="Delete category"
              title={`Delete ${node.name}?`}
              description={
                hasChildren
                  ? "Removes the category and its subcategories. Models or assets still using it must be moved or deleted first."
                  : "Deletes the category. Models or assets using it must be moved or deleted first."
              }
            />
          </span>
        );

        return (
          <li key={node.id}>
            {hasChildren ? (
              <details open={isOpen} className="group">
                <summary
                  className={`${rowClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                >
                  {chevron}
                  {label}
                  {actions}
                </summary>
                <CatTree
                  nodes={node.children}
                  selected={selected}
                  codes={codes}
                  depth={depth + 1}
                />
              </details>
            ) : (
              <div className={rowClass}>
                {chevron}
                {label}
                {actions}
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
    error?: string;
    ok?: string;
  }>;
}) {
  const {
    category: categoryParam,
    parent,
    error,
    ok,
  } = await searchParams;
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
  const modelCategories = categoryOptions(categories);
  const categoryCodes = categories
    .map((cat) => cat.code)
    .filter((code): code is string => Boolean(code));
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

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          {error}
        </p>
      )}
      {ok && (
        <p
          role="status"
          className="rounded-lg border border-positive/15 bg-positive-soft px-4 py-3 text-sm text-positive"
        >
          {ok}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="card-title mb-3">Categories</h2>
          <CatTree nodes={tree} selected={category} codes={categoryCodes} />

          <form
            action={createCategory}
            className="form-section mt-5"
          >
            <p className="section-label">
              {parent ? "Add subcategory" : "New category"}
            </p>
            <CategoryFields codes={categoryCodes} />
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
              <button className={category ? "btn-ghost" : "btn-primary"}>
                Add category
              </button>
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
                <thead className="border-b border-line">
                  <tr>
                    <th className="th">Model</th>
                    <th className="th">Make</th>
                    <th className="th">Weight</th>
                    <th className="th">Dimensions</th>
                    <th className="th">Replacement cost</th>
                    <th className="th">
                      <span className="sr-only">Actions</span>
                    </th>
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
                        <ModelEditor
                          model={model}
                          categoryId={category}
                          categories={modelCategories}
                        />
                        <ConfirmAction
                          action={deleteModel}
                          toast="removed"
                          hidden={{ id: model.id, category_id: category }}
                          trigger={
                            <TrashIcon />
                          }
                          triggerClassName="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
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
