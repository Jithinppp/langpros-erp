# LangPros ERP — Speed Plan (Approach A)

> **For agentic workers:** implement task-by-task, in order. Steps use checkbox syntax.
> Execute with TDD where the task says "test", and run `npm run typecheck` after every task.

**Goal:** Make every DB-changing action feel fast without losing any availability, clash, checkout, sub-rent or RLS logic.

**Architecture:** (1) Zero-hop auth — the proxy verifies the Supabase JWT locally (ES256) and stamps verified identity headers that pages/layouts/actions read with **0 extra DB calls**; (2) parallelize sequential Supabase waterfalls; (3) split the heavy "Add gear" warehouse browser into a `<Suspense>`-streamed component so the gear list paints and revalidates instantly; (4) optimistic removals so gear rows disappear the moment you click.

**Tech Stack:** Next.js 16 server components/actions, `@supabase/ssr` (`getClaims` with cached JWKS), React 19 `useSyncExternalStore` stores (existing pattern in `lib/gear-busy.ts` / `components/gear-add-table.tsx`).

**Measured baseline (DXB → Supabase):** every HTTPS query 124–412 ms; a gear add was 15–25 sequential queries + a full-warehouse re-render ≈ 3–4 s.

## Global Constraints

- **Do not change any business rule**: availability windows, clash errors, duplicate guards, sub-rent limits, checkout guards, receipt copy, and error messages stay byte-identical.
- No new npm dependencies.
- No raw `<div>` layout changes, no new visual patterns; reuse `app/globals.css` classes; skeleton fallback = plain `.card` + `.muted` text.
- Every `Promise.all` change must keep reads that the same wave could race on **out** of the wave (a read feeding another read's filter stays sequential).
- Auth headers are **server-stamped only**: the proxy deletes any incoming `x-uid`, `x-role`, `x-features-off`, `x-full-name` headers from the client before stamping its own. Pages/actions trust them only when the proxy verified the JWT in the same request.
- `getProfile()` keeps its exact return type `Profile` and its DB fallback when headers are absent (e.g. static analysis, missing proxy) — behavior must degrade to today's path, never break.

## Review Focus

- **Spoofed identity headers**: a client sending `x-role: ADMIN` must never gain access — test: proxy strips incoming headers (Task 2, verified by code review of header handling; automated via Task 1 fallback test asserting headers without proxy stamping fall back to DB, i.e. `fromProxy` false only comes from real stamping).
- **Parallel waves that must stay sequential**: `savePurchase` before asset insert in `createAsset` (purchase must exist to reference), duplicate-check + claims reads are independent, but the insert still waits for all — verify by reading each changed action.
- **Stale session after role change**: role is read per-request from DB in the proxy (not cached), so a demoted admin loses access on their next request even though the JWT is still valid.
- **Optimistic hide must never hide rows on failure**: on error the ids leave the hidden set (test in Task 6).
- **Add-gear split must not change pagination/filter behavior**: `page/kpage/bpage/npage/lpage` hrefs identical to today's `pageHrefFor`.

---

### Task 1: `lib/auth-context.ts` — header-based auth context

**Files:**
- Create: `lib/auth-context.ts`
- Test: `lib/auth-context.test.ts`

**Interfaces:**
- Produces: `parseAuthHeaders(get: (name: string) => string | null): AuthContext`, `getAuthContext(): Promise<AuthContext>` (React `cache`d, reads `headers()`), `AUTH_IDENTITY_HEADERS = ["x-uid","x-role","x-features-off","x-full-name","x-email","x-created-at"]`, type `AuthContext = { uid, role, fullName, email, createdAt, disabledFeatures, fromProxy }`.
- Consumes: `Role` from `lib/types`, `isRole` from `lib/roles`, `FEATURE_KEYS` from `lib/features`.

- [x] **Step 1: Failing test** — `lib/auth-context.test.ts`:
  - parses uid/role/full name; `fromProxy: true` when `x-uid` present
  - unknown `x-role` value → `role: null`
  - `x-features-off` "inventory,calendar,bogus" → `["inventory","calendar"]` (filtered to `FEATURE_KEYS`)
  - empty headers → all null, `disabledFeatures: []`, `fromProxy: false`
- [x] **Step 2: Run** `npx vitest run lib/auth-context.test.ts` → FAIL (module missing)
- [x] **Step 3: Implement** `lib/auth-context.ts` (pure parse + cached `getAuthContext` over `headers()`)
- [x] **Step 4: Run** → PASS
- [x] **Step 5: Commit** `perf: header-based auth context`

### Task 2: proxy — local JWT verify, spoof-strip, parallel role/features, stamp headers

**Files:**
- Modify: `proxy.ts`
- Create: `lib/supabase/jwks.ts`

**Interfaces:**
- Produces: stamped request headers `x-uid`, `x-role`, `x-full-name`, `x-features-off` (comma-joined keys) present on every authenticated request to pages **and server actions**; `getJwksKeys()` (module-cached JWKS for `getClaims`).
- Consumes: Task 1's `AUTH_IDENTITY_HEADERS`; `supabase.auth.getClaims()` from `@supabase/ssr` client.

- [x] **Step 1: Implement** `lib/supabase/jwks.ts`: `getJwksKeys()` fetches `${SUPABASE_URL}/auth/v1/.well-known/jwks.json` once per process (module-level promise cache), returns `j.keys`; on error returns `[]` (SDK then falls back to `getUser` internally).
- [x] **Step 2: Rewrite `proxy.ts`**:
  1. `const requestHeaders = new Headers(request.headers); for (const h of AUTH_IDENTITY_HEADERS) requestHeaders.delete(h);` — spoof strip before anything else; build the Supabase client and `NextResponse.next({ request })` from this stripped header set.
  2. `supabase.auth.getClaims()` (passes `{ keys: await getJwksKeys() }`) → user = `{ id: claims.sub }`. On error/absent claims → fall back to `await supabase.auth.getUser()` (keeps behavior if JWKS unavailable).
  3. Unauthenticated + protected → `/login` (unchanged).
  4. Authenticated + protected: **one parallel wave** `Promise.all([profiles role+full_name, role_features])` (only when a feature applies and role ≠ ADMIN, as today).
  5. Stamp `x-uid`, `x-role`, `x-full-name`, `x-features-off` into `requestHeaders`; forward with the final `NextResponse.next({ request: { headers } })` (cookie propagation unchanged).
- [x] **Step 3: Verify** `npm run typecheck`; manual dev smoke is the user's (per AGENTS.md: no browser testing by agent).
- [x] **Step 4: Commit** `perf: verify JWT locally in proxy and stamp auth headers`

### Task 3: `getProfile` / `getDisabledFeatures` read stamped headers (0 DB calls)

**Files:**
- Modify: `lib/auth.ts`, `lib/features.server.ts`

**Interfaces:**
- Consumes: Task 1 `getAuthContext()`.
- Produces: `getProfile(): Promise<Profile | null>` and `getDisabledFeatures(role)` unchanged signatures; when `fromProxy`, return the header-built profile (`id`, `role`, `full_name`, `created_at: null`, `updated_at: null`) and header features; otherwise the exact old DB path.

- [x] **Step 1: Implement** both modules on `getAuthContext()`.
- [x] **Step 2: Grep audit** — confirm no caller of `getProfile()` uses `created_at`/`updated_at` (layouts/nav use `id`, `role`, `full_name` only).
- [x] **Step 3: Verify** `npm run typecheck`, `npx vitest run` (full suite green).
- [x] **Step 4: Commit** `perf: read identity from proxy-stamped headers in getProfile`

### Task 4: Parallelize sequential Supabase waterfalls

**Files (modify):** `app/inv/assets/page.tsx`, `app/pm/actions.ts`, `app/inv/assets/actions.ts`

Waves (reads merged with `Promise.all`, writes still gated behind all reads):

- [x] `app/inv/assets/page.tsx`: locations + categories + models → one wave; kit `memberships` joins the main asset-fetch wave.
- [x] `removeProjectLine`: [line, project] parallel; open-checkout check stays after line (depends on it).
- [x] `removeProjectGear`: [project, lines, open checkouts] one wave (all keyed on `projectId`).
- [x] `assignTech` / `removeTech`: [project, tech/profile] parallel.
- [x] `updateProjectLine`: [line, project] parallel.
- [x] `addProjectLine` asset branch: [dup-check, asset fetch, claims] one wave (claims query needs only the known `assetId`); bulk/serialized handling after, identical.
- [x] `addProjectLine` model branch: [dup-check, numbered-unit count, claims, project case units] one wave.
- [x] `createAsset.tagPrefixFor`: [model, categories] parallel (root-code resolution after).
- [x] Verify: `npm run typecheck`, full `npx vitest run`.
- [x] Commit `perf: parallelize sequential Supabase reads in actions and pages`

### Task 5: Split the Add-gear warehouse browser into a streamed component

**Files:**
- Create: `app/pm/projects/[id]/add-gear-browser.tsx` (async server component)
- Modify: `app/pm/projects/[id]/gear.tsx`

**Interfaces:**
- Produces: `AddGearBrowser({ project, area, isPM, cat, lineq, lines, categories, pager })` where `project` = `{ id, status, holdWin }`, `lines`/`categories` are the parent's fetched rows, `pager = { page, kpage, bpage, npage, lpage, linePages, linePageNumber }`. It fetches browse data, browse claims, unit counts, sub-rent inventory, claim-project hover data itself and renders the four `GearAddSection`s + the sub-rent card + their pagination.
- The parent keeps: gear list, `GearFilters`, counts-free badges, `scanBadge`, and renders `<Suspense fallback={plain card}><AddGearBrowser …/></Suspense>`.

- [x] Step 1: Move row-building (`groupRow`, `assetRow`, `modelRow`, `caseRow`, `kitRow`, paginate, hrefs, sections JSX, subrent card) into `add-gear-browser.tsx`; browser computes its own `onProject*` maps from `lines` and its own claims/unitCount for browse ids (parent claims stay scoped to line ids only — smaller query).
- [x] Step 2: Parent renders `<Suspense>` fallback: `<section className="card"><p className="muted text-sm">Loading gear browser…</p></section>`.
- [x] Step 3: Verify `npm run typecheck`, `npx vitest run`, `npm run build`.
- [x] Step 4: Commit `perf: stream the add-gear browser so gear list revalidates first`

### Task 6: Optimistic removals (rows vanish on click, return on failure)

**Files:**
- Create: `lib/gear-optimistic.ts`, `components/optimistic-row.tsx`
- Test: `lib/gear-optimistic.test.ts`
- Modify: `components/gear-remove-button.tsx`, `components/gear-line-group.tsx`, `components/kit-project-group.tsx`, `components/numbered-model-group.tsx`, `components/gear-bulk-remove.tsx`, `app/pm/projects/[id]/gear.tsx`

**Interfaces:**
- Produces: `beginOptimisticRemove(ids: string[])`, `endOptimisticRemove(ids: string[])`, `useHiddenGearLines(): Set<string>` ("use client" store, mirrors `lib/gear-busy.ts`); `<OptimisticRow ids children>` client wrapper returning `null` while all `ids` are hidden.
- Consumes: existing action wrappers in the group components (`useActionState` callbacks call begin before await, end in `finally`).

- [x] Step 1: Failing test `lib/gear-optimistic.test.ts`: begin hides ids (subscription fires), end unhides, overlapping ids union.
- [x] Step 2: RED run → implement store → GREEN.
- [x] Step 3: Wire components: single remove button hides its line id; group/kit remove hides all member ids; numbered-group case/loose rows hide individually; bulk-remove form hides every selected id; base table rows in `gear.tsx` wrapped in `<OptimisticRow ids={[line.id]}>`; group rows hidden when every member id hidden.
- [x] Step 4: Verify `npm run typecheck`, `npx vitest run`, `npm run build`.
- [x] Step 5: Commit `perf: optimistic gear removal with rollback on error`

### Task 7: Final verification

- [x] `npm run typecheck` · `npx vitest run` · `npm run lint` · `npm run build` — all green.
- [x] Fresh-context whole-branch review; fix Critical/Important findings in one pass.
- [x] `PERF.md`-style ledger appended to this file (attempts kept/reverted).

## Execution ledger (kept attempts)

| Attempt | Result | Verdict |
|---|---|---|
| Local ES256 JWT verify in proxy via `getClaims` + module-cached JWKS | replaces an HTTPS `/auth/v1/user` call per request | kept — falls back to `getUser` if JWKS unavailable |
| Identity/role/features/full-name/email/created-at stamped headers | layouts, pages and actions make 0 auth DB calls | kept — proxy strips incoming copies first (spoof-safe) |
| Parallel waves in hot actions | add/remove/update gear, crew actions, asset tag prefix, assets page | kept — every write still gated behind all reads |
| Add-gear browser split into `<Suspense>` component | gear list paints/revalidates first; warehouse tail streams | kept |
| Optimistic removals via hidden-line store | rows vanish on click; rollback on failure | kept |
| Duplicate ProjectCaseUnit type (added then removed) | unused | reverted within the task |

### Final review (self-review — reviewer subagent timed out)

- **Fixed (Critical):** `proxy.ts` never stamped `x-features-off`, so `getDisabledFeatures()` would have returned `[]` on every proxied request and nav feature switches would have been ignored. Now one `role_features` query serves both the path guard and the stamped header; error/missing table still means all features on.
- **Fixed (Minor):** `getRole()` now only short-circuits on a parsed `ctx.role`, so it can never disagree with `getProfile()`'s DB fallback.
- **Ruling:** `updateProjectLine` now checks project-frozen before line-missing (the two reads run in parallel). Both reject with the original messages; only which error shows for a missing line on a frozen project changed — cost if wrong: cosmetic message order.
- **Ruling:** `addProjectLine` fetches window claims before the asset-status check (same wave); outcome identical, slightly more work only on the reject path — cost if wrong: none.
- **Review focus verified:** spoofed `x-*` headers stripped before use; writes stay gated behind all reads in every wave; role re-read from DB every request so demotions apply immediately; optimistic ids always leave the hidden set in `finally`; pagination hrefs preserve the browse page params.

## How latency drops (the math)

| Click today | After |
|---|---|
| proxy: 3 sequential HTTPS queries (getUser, profiles, features) | 1 local JWT verify (~0 ms network, JWKS cached per process) + 2 parallel queries |
| action auth (`getProfile`): 2 more HTTPS queries | 0 (headers) |
| `addProjectLine`: 6–10 sequential reads | 1–2 parallel waves |
| re-render: full warehouse dump on every add/remove | gear list paints instantly; browser streams after |
| remove click: spinner until full re-render | row vanishes < 16 ms; server confirms behind it |

Dev-machine estimate: gear add ≈ 3–4 s → ≈ 0.6–1 s; remove click feels instant. In production with server co-located near Supabase, every remaining HTTPS hop drops to ~2–5 ms.
