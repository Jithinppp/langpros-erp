# Numbered-unit purchases + archived units — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record a vendor invoice once and attach the numbered units it bought, and give archived units a page with a permanent delete.

**Architecture:** A `purchases` row (`vendor`, `invoice_no`, `purchase_date`, `total_cost`) with `numbered_units.purchase_id`. The add-units form picks an existing purchase or records a new one; the purchase page lists its units. Archived units are the soft-deleted rows, with a security-definer RPC for the hard delete.

**Tech Stack:** Next.js App Router (server components + server actions), Supabase/Postgres with RLS, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-numbered-unit-purchases-design.md`

## Global Constraints

- INV only. Pages live under `/inv` (layout gates on role INV); data access uses `is_inv()`.
- Units are soft-deleted via `deleted_at`; codes are never reused.
- `checkouts.unit_id` is `on delete restrict`; a hard delete clears that unit's checkouts first.
- `vendor` is free text, matching `assets.vendor` — no supplier FK.
- Purchase fields are optional; blank means no purchase recorded.
- Follow `DESIGN.md`: `.card`, `.th`, `.td`, `.input`, `.btn-*`, `ConfirmAction`, toasts via `pushNamedReceipt`.

## Review Focus

- A unit with no purchase must render everywhere without a stray "·" or an empty detail row.
- An invoice covering several models must list every unit, not just one model's.
- Deleting a purchase-less unit permanently must not fail on a null FK.
- The archived list must never show a live unit, and the permanent delete must never fire on one.
- A failed unit insert after a successful purchase insert leaves an empty purchase (accepted); it must not duplicate the invoice on retry.

---

### Task 1: Migration 0046

**Files:**
- Create: `supabase/migrations/0046_numbered_unit_purchases.sql`

**Interfaces:**
- Produces: table `public.purchases`, column `public.numbered_units.purchase_id`, function `public.hard_delete_numbered_unit(p_unit uuid)`.

- [ ] **Step 1: Write the migration**

```sql
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  vendor text,
  invoice_no text,
  purchase_date date,
  total_cost numeric(12,2) check (total_cost >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.purchases enable row level security;
create policy purchases_inv_all on public.purchases
  for all using (public.is_inv()) with check (public.is_inv());
create policy purchases_read on public.purchases
  for select using (auth.role() = 'authenticated');

create trigger trg_log_purchases
  after insert or update or delete on public.purchases
  for each row execute function public.log();

alter table public.numbered_units
  add column purchase_id uuid references public.purchases(id) on delete set null;
create index numbered_units_purchase_idx on public.numbered_units(purchase_id);

-- Permanent delete mirrors hard_delete_asset: archived rows only, INV only,
-- and the unit's checkout history goes with it.
create or replace function public.hard_delete_numbered_unit(p_unit uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete units';
  end if;

  if not exists (
    select 1 from public.numbered_units
    where id = p_unit and deleted_at is not null
  ) then
    raise exception 'Only an archived unit can be permanently deleted';
  end if;

  delete from public.checkouts where unit_id = p_unit;
  delete from public.numbered_units where id = p_unit and deleted_at is not null;
end;
$$;

grant execute on function public.hard_delete_numbered_unit(uuid) to authenticated;
```

- [ ] **Step 2: Check it parses**

Read the file against `supabase/migrations/0044_archived_assets.sql` for the RPC shape and `0025_suppliers.sql` for the policy pair. There is no local database; the user applies migrations.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0046_numbered_unit_purchases.sql
git commit -m "feat(db): purchases table, unit purchase link, archived-unit delete"
```

---

### Task 2: Types

**Files:**
- Modify: `lib/types.ts` (`NumberedUnit`, the `Database` tables map, `numbered_units` relationships)

**Interfaces:**
- Produces: `export type Purchase = { id: string; vendor: string | null; invoice_no: string | null; purchase_date: string | null; total_cost: number | null; created_at: string; updated_at: string }`; `NumberedUnit.purchase_id: string | null`; `Database.public.Tables.purchases`.

- [ ] **Step 1: Add `Purchase` and the column**

Mirror `UnitCase` for the type and `Table<Purchase>` for the entry. Add to `NumberedUnit`:

```ts
purchase_id: string | null;
```

Add the relationship to `numbered_units`:

```ts
{ foreignKeyName: "numbered_units_purchase_id_fkey"; columns: ["purchase_id"]; referencedRelation: "purchases"; referencedColumns: ["id"] }
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no output (clean).

- [ ] **Step 3: Commit**

```bash
git add lib/types.ts
git commit -m "feat(types): purchases and the unit purchase link"
```

---

### Task 3: Purchase choice helper (TDD)

**Files:**
- Create: `lib/purchases.ts`, `lib/purchases.test.ts`

**Interfaces:**
- Produces: `purchaseChoice(input): PurchaseChoice`, where

```ts
export type PurchaseChoice =
  | { kind: "none" }
  | { kind: "existing"; id: string }
  | { kind: "new"; vendor: string | null; invoice_no: string | null; purchase_date: string | null; total_cost: number | null };

export function purchaseChoice(input: {
  existing: string | null;
  vendor: string | null;
  invoice_no: string | null;
  purchase_date: string | null;
  total_cost: number | null;
}): PurchaseChoice;

export function purchaseLine(p: {
  invoice_no: string | null;
  vendor: string | null;
  purchase_date: string | null;
}): string; // "INV-1 · Bosch · 12/03/2026", nulls dropped, "Purchase" when all null
```

- [ ] **Step 1: Write the failing test**

```ts
describe("purchaseChoice", () => {
  it("records nothing when the block is blank", () => {
    expect(purchaseChoice({ existing: null, vendor: null, invoice_no: null, purchase_date: null, total_cost: null })).toEqual({ kind: "none" });
  });

  it("links to the picked purchase and ignores the new fields", () => {
    expect(purchaseChoice({ existing: "p1", vendor: "Bosch", invoice_no: "INV-1", purchase_date: "2026-03-12", total_cost: 10 })).toEqual({ kind: "existing", id: "p1" });
  });

  it("records a new purchase when any field is filled", () => {
    expect(purchaseChoice({ existing: null, vendor: "Bosch", invoice_no: null, purchase_date: null, total_cost: null })).toEqual({ kind: "new", vendor: "Bosch", invoice_no: null, purchase_date: null, total_cost: null });
    expect(purchaseChoice({ existing: null, vendor: null, invoice_no: "INV-1", purchase_date: null, total_cost: 12.5 })).toEqual({ kind: "new", vendor: null, invoice_no: "INV-1", purchase_date: null, total_cost: 12.5 });
  });
});

describe("purchaseLine", () => {
  it("joins invoice, vendor and date", () => {
    expect(purchaseLine({ invoice_no: "INV-1", vendor: "Bosch", purchase_date: "2026-03-12" })).toBe("INV-1 · Bosch · 12/03/2026");
  });

  it("drops the parts that are missing, with no stray separator", () => {
    expect(purchaseLine({ invoice_no: null, vendor: "Bosch", purchase_date: null })).toBe("Bosch");
    expect(purchaseLine({ invoice_no: "INV-1", vendor: null, purchase_date: null })).toBe("INV-1");
    expect(purchaseLine({ invoice_no: null, vendor: null, purchase_date: null })).toBe("Purchase");
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run lib/purchases.test.ts`
Expected: FAIL — `purchaseChoice is not a function` / cannot resolve `./purchases`.

- [ ] **Step 3: Implement**

`existing` wins; otherwise any non-null field makes a `new` choice; otherwise `none`.
`purchaseLine` uses `formatDate` from `@/lib/when` for the date and `.filter(Boolean).join(" · ")`.

- [ ] **Step 4: Run it to make sure it passes**

Run: `npx vitest run lib/purchases.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/purchases.ts lib/purchases.test.ts
git commit -m "feat(purchases): decide between an existing invoice, a new one, or none"
```

---

### Task 4: Add-units form and action

**Files:**
- Modify: `app/inv/devices/new/page.tsx`, `app/inv/devices/actions.ts` (`createDevices`)

**Interfaces:**
- Consumes: `purchaseChoice` (Task 3), `Purchase` (Task 2).
- Produces: form fields `purchase_id`, `purchase_vendor`, `purchase_invoice`, `purchase_date`, `purchase_cost`.

- [ ] **Step 1: Load recent purchases in the page**

Add to the existing `Promise.all`:

```ts
supabase.from("purchases").select("id, vendor, invoice_no, purchase_date").order("created_at", { ascending: false }).limit(50)
```

- [ ] **Step 2: Render the optional Purchase block**

After the Notes field, a bordered group with a select `purchase_id` (`— none —` plus options labelled with `purchaseLine`) and four inputs: `purchase_vendor` (maxLength 120), `purchase_invoice` (maxLength 60), `purchase_date` (type date), `purchase_cost` (type number, min 0, step 0.01). A one-line hint: "Pick an invoice, or fill the fields to record a new one. Leave both blank to skip." Render the select only when there is at least one purchase.

- [ ] **Step 3: Resolve the purchase in `createDevices`**

After the model and category-code checks, immediately before the unit insert (so an invalid
model or quantity never leaves an orphan purchase):

```ts
let purchaseId: string | null = null;
try {
  const choice = purchaseChoice({
    existing: text(formData, "purchase_id", 36),
    vendor: text(formData, "purchase_vendor", 120),
    invoice_no: text(formData, "purchase_invoice", 60),
    purchase_date: date(formData, "purchase_date", "Purchase date"),
    total_cost: number(formData, "purchase_cost", "Total cost", { min: 0 }),
  });
  if (choice.kind === "existing") purchaseId = choice.id;
  if (choice.kind === "new") {
    const { data, error } = await supabase.from("purchases").insert({
      vendor: choice.vendor,
      invoice_no: choice.invoice_no,
      purchase_date: choice.purchase_date,
      total_cost: choice.total_cost,
    }).select("id").single();
    if (error || !data) return fail("Could not save the purchase.");
    purchaseId = data.id;
  }
} catch (error) {
  return fail(error instanceof Error ? error.message : "Could not read the purchase details.");
}
```

`date` and `number` both throw `ValidationError`, which the existing `try` turns into a `fail()`. Then add `purchase_id: purchaseId` to every row built for the unit insert.

- [ ] **Step 4: Add the Log filter pill**

Add `"purchases"` to `LOG_ENTITIES` in `lib/queries/log.ts`, so the Log page lists what
was recorded on an invoice (`trg_log_purchases` from Task 1 writes the rows).

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit && npx eslint app/inv/devices`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add app/inv/devices/new/page.tsx app/inv/devices/actions.ts lib/queries/log.ts
git commit -m "feat(units): record the invoice once when adding a batch"
```

---

### Task 5: Purchase row on the unit page

**Files:**
- Modify: `app/inv/devices/[id]/page.tsx`

**Interfaces:**
- Consumes: `purchases` join, `formatDate` from `@/lib/when`.

- [ ] **Step 1: Join the purchase**

Extend the unit select with `purchases(id, vendor, invoice_no, purchase_date)` and add `purchases: { id: string; vendor: string | null; invoice_no: string | null; purchase_date: string | null } | null` to the row type.

- [ ] **Step 2: Add the detail row**

After "Location", before "Added":

```ts
{
  label: "Purchase",
  value: purchase ? (
    <Link href={areaLink(`/inv/purchases/${purchase.id}`)} className="link-quiet">
      {purchaseLine(purchase)}
    </Link>
  ) : null,
  icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6"),
}
```

`DetailGrid` hides null rows, so a unit without a purchase shows nothing. Do not remove
the page's `.is("deleted_at", null)` filter: archived units stay 404 here and appear only
on the archived list and purchase page.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npx eslint app/inv/devices`
Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add app/inv/devices/[id]/page.tsx
git commit -m "feat(units): show the invoice a unit was bought on"
```

---

### Task 6: Purchase page

**Files:**
- Create: `app/inv/purchases/[id]/page.tsx`

**Interfaces:**
- Consumes: `purchases`, `numbered_units` with `models(name, make)`, `locations(name)`.

- [ ] **Step 1: Build the page**

`params: Promise<{ id: string }>`; `notFound()` when the purchase row is missing. Header: `section-label` "Inventory", `page-title` = `invoice_no ?? "Purchase"`, muted line `[vendor, formatDate(purchase_date), formatMoney(total_cost)].filter(Boolean).join(" · ")` (the total is not part of `purchaseLine`). Then a `card-flush` table of its units (code, model, serial, location, status) ordered by `code`; a unit with `deleted_at` shows "deleted" instead of its status. Subtitle: `N units` (count from the rows). Empty state: "No units recorded on this invoice yet."

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit && npx eslint app/inv/purchases && npx next build`
Expected: build succeeds; route appears in the output.

- [ ] **Step 3: Commit**

```bash
git add app/inv/purchases
git commit -m "feat(purchases): list the units bought on an invoice"
```

---

### Task 7: Archived units

**Files:**
- Create: `app/inv/devices/archived/page.tsx`
- Modify: `app/inv/devices/page.tsx` (Archived link), `app/inv/devices/actions.ts` (`hardDeleteUnit`), `app/inv/assets/archived/page.tsx` (toast fix)

**Interfaces:**
- Consumes: `hard_delete_numbered_unit` (Task 1).
- Produces: `export async function hardDeleteUnit(formData: FormData): Promise<{ error?: string; receipt?: string }>`.

- [ ] **Step 1: Add the action**

```ts
export async function hardDeleteUnit(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return { error: "Missing unit id." };
  const { error } = await supabase.rpc("hard_delete_numbered_unit", { p_unit: id });
  if (error) { logServerError("units.hardDelete", error); return { error: error.message || "Could not delete the unit." }; }
  revalidatePath("/inv/devices/archived");
  revalidatePath("/inv/devices");
  return { receipt: "unit" };
}
```

- [ ] **Step 2: Build `/inv/devices/archived`**

Query `numbered_units` with `deleted_at` not null, joined `models(name, make)`, `locations(name)`, `purchases(invoice_no)`, ordered `deleted_at` desc. Table: code (mono), model, serial, location, purchase, deleted (`formatWhen`), and a `ConfirmAction` with `toast="removed"` and `refreshHref` set to the page path, trigger "Delete permanently", description noting the checkout history goes too. Rows are
not links (the unit detail page 404s archived units). Title: "Archived units", subtitle `N archived units. Deleting one here removes the record for good.` Empty: "Nothing archived."

- [ ] **Step 3: Link it from the units list**

Next to the search form on `/inv/devices`, an `Archived` `.btn-ghost` link to `areaLink("/inv/devices/archived")`.

- [ ] **Step 4: Fix the archived-assets toast**

In `app/inv/assets/archived/page.tsx`, add `toast="removed"` and `refreshHref="/inv/assets/archived"` to the `ConfirmAction` (its action returns a receipt, so without `toast` the dialog never closes).

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit && npx eslint . && npx vitest run && npx next build`
Expected: all clean, 157+ tests pass.

- [ ] **Step 6: Commit**

```bash
git add app/inv/devices app/inv/assets/archived/page.tsx
git commit -m "feat(units): archived list with permanent delete"
```

---

### Task 8: Design doc

- [ ] **Step 1: Commit the spec and plan**

```bash
git add docs/superpowers/specs/2026-12-17-numbered-unit-purchases-design.md docs/superpowers/plans/2026-12-17-numbered-unit-purchases.md
git commit -m "docs: numbered-unit purchases design and plan"
```
