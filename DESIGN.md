# LangPros ERP — Design System

Authoritative tokens and component classes live in `app/globals.css`. Product
truth lives in `PRODUCT.md`. This file records the visual world and the rules
that keep it coherent.

## 0. 2026-12-27 refresh

The app now follows a **Neobank-inspired** system:

- **Type:** Sora, loaded through `next/font` as `--font-sora`.
- **Canvas:** light grey `#F5F5F2`; white cards on `24px` corners.
- **Ink:** `#171717` text, `#0A0A0A` strongest labels.
- **Accent:** lime `#D4F65A`, lime-soft `#EEFFD0`, lime-border `#A9D726`.
- **Controls:** black primary pills with white text, soft grey secondary pills,
  lime active pills, light grey `14px` inputs with lime focus outlines.
- **Status:** lime-tinted success, purple info, amber warning, coral error.

This refresh supersedes the older Gemini token values below until the full
token table is rewritten.

## 1. Look

A clean Gemini-style product shell: warm off-white canvas `#FAF9F9`, a fixed
white 288px left rail with no border, one pale sky-blue primary action per
screen, Google-blue text links, and chip-grey secondary controls. Depth comes
from white surfaces and soft shadows on the off-white canvas — never hairlines
or outlines. A soft sky-blue glow (`#C2E2FD`) sits behind the top of the main
area and the sign-in task. Every control is a full pill; content cards use
large 20–40px radii. Typography is light Google Sans Flex (320–540 weights):
big calm headings, medium-weight small labels, no uppercase or tracking
except where a code token requires it.

Operational data keeps semantic pills inside that shell: Mint pastel for
available / free / on-site, blue pastel for checked out / confirmed / info,
orange pastel for prep / repair / warning / zero-free, coral-red pastel for
missing / short / clash, neutral chip grey for draft / completed / retired.
Tables stay minimal: muted 13px column labels, ink cells, whitespace only —
no header band, no zebra stripes, no row dividers, and a subtle chip-grey row
hover matching sidebar tabs.

Design direction adapted from `gemini/DESIGN.md` (getdesign.md analysis; a
third-party analysis, not affiliated with Gemini). Google Sans Flex is loaded
through `next/font` as `--font-google-sans`; the soft status-badge colours from
the earlier supplied boards remain in the data layer.

## 2. Tokens

| Token | Value | Role |
|---|---|---|
| `--color-page` | `#FAF9F9` | Warm off-white canvas |
| `--color-soft` | `#F2F0F0` | Chip grey: secondary pills, active rail row, disabled fields |
| `--color-soft-hover` | `#E8E6E6` | Chip hover |
| `--color-brand` | `#0B57D0` | Google Blue text/action alias (links, focus) |
| `--color-brand-dark` | `#0842A0` | Link/action hover |
| `--color-brand-soft` | `#E8F0FE` | Pale blue selected-UI tint |
| `--color-primary` | `#9DD2FF` | Pale sky primary pill fill |
| `--color-primary-hover` | `#8AC5F5` | Primary pill hover |
| `--color-on-primary` | `#000000` | Black labels on sky pills |
| `--color-link` | `#0B57D0` | Text links (never a large fill) |
| `--color-link-hover` | `#0842A0` | Link hover |
| `--color-glow` | `#C2E2FD` | Soft sky glow and text selection |
| `--color-ink` | `#1F1F1F` | Body and headings |
| `--color-ink-black` | `#000000` | Rail labels and strongest labels |
| `--color-muted` | `#444746` | Secondary text, support copy |
| `--color-quiet` | `#737373` | Placeholders, legal footer, quiet icons |
| `--color-icon` | `#727676` | Search / input glyphs |
| `--color-line` | `transparent` | Legacy border utility is inert |
| `--color-info` / `-soft` | `#2F5FE0` / `#E4EAFF` | Checked out / confirmed / info pills |
| `--color-positive` / `-soft` | `#146C2E` / `#D7F5DA` | Available / free / on-site pills |
| `--color-warning` / `-soft` | `#9A4300` / `#FFE8D6` | Prep / repair / warning / zero-free pills |
| `--color-negative` / `-soft` | `#B3261E` / `#FCE7E7` | Missing / short / clash pills |
| `--color-row-hover` | `#F2F0F0` | Subtle table-row hover matching sidebar tabs |
| `--color-row-stripe` | `transparent` | Table zebra intentionally removed |
| text selection | `#C2E2FD` on `#000000` | Sky glow highlighter |

Status is semantic: available/free/on-site = green, checked out / confirmed /
committed / own = blue, prep / repair / warning / zero-free = orange, missing /
short / clash = coral-red, draft / completed / retired = chip grey + muted.
Use the tokens (`text-positive`, `bg-negative-soft`, …); never raw Tailwind
palette classes.

## 3. Type

One variable family: **Google Sans Flex** loaded via `next/font` as
`--font-google-sans`; weight does the work, size stays modest.

- Page title (`display`): 36/44, weight 320, tracking 0 (32/36 below `sm`)
- Section heading: 28/36, weight 350
- Card title: 16/22, weight 540; modal title 18/24, weight 540
- Body: 16/24, weight 400; supporting copy 14/20 in `muted`
- Button: 14/20, weight 500
- Label: 13/17, weight 400; strong label 13/17 weight 540
- Section/rail group label: 13/17, weight 400, `muted` — sentence case, no
  uppercase or tracking
- Table head: 13/17, weight 500, `muted`, sentence case
- Table cell: 14/20, weight 400, `ink`, tabular numerals; 12px row padding
- Code/IDs: monospace only for identifiers, job numbers and codes

## 4. Shape and elevation

- Rail/buttons/inputs/badges: full pill (`rounded-full`); active rail rows are
  chip-grey pills with 540 weight.
- Content cards: 28px corners; small tiles/thumbnails 20px; large showcase
  panels 40px.
- No borders or hairlines. Surfaces separate by white on `#FAF9F9` plus:
  - Level 0: rail, canvas, flat chips and pills.
  - Level 1: cards/tiles `0 0 20px rgba(0,0,0,0.04)`.
  - Level 2: prompt/search inputs `0 2px 8px -2px rgba(0,0,0,0.16)`.
- Spacing on an 8px base: 4/8/12/16/24/32/40px; page gutters 16–32px.
- Semantic tokens in `globals.css`: `--radius-card` (28px), `--radius-popover`
  (24px), and `--shadow-card`, `--shadow-control`, `--shadow-control-focus`,
  `--shadow-primary`, `--shadow-popover`, `--shadow-modal`, `--shadow-toast`.
  Components use these tokens instead of raw shadow/radius literals.

## 5. Components (`components/ui` + `app/globals.css`)

**shadcn/ui is the component layer** (`components.json`, style `radix-nova`,
Radix UI + Tailwind + `cn`). The generated primitives in `components/ui/*` are
themed with the Gemini variables below and used across the app:

- **Tables:** every data table uses `Table`, `TableHeader`, `TableBody`,
  `TableRow`, `TableHead`, `TableCell` from `components/ui/table.tsx`, styled
  minimally — muted 13px sentence-case labels, ink cells, no header band, no
  row dividers, no zebra stripes, subtle chip-grey row hover (`hover:bg-soft`). Every table sits inside the
  padded white `.card` (28px corners) so it is inset from the card edges; use
  no tick column unless the table has a bulk action.
- **Forms:** `Input`, `Textarea`, `Label` from `components/ui/*`; 40px
  full-pill white fields with the `shadow-control` token, no border, quiet
  placeholder, and an explicit 2px Google-blue `focus-visible` outline.
  Disabled fields use cursor, opacity and native disabled together.
- **Dropdowns:** `components/select-menu.tsx` wraps shadcn `Select` (Radix)
  under its existing props API and hidden form input; every dropdown in the
  app uses it, never a native `<select>`. Triggers are 40px pills with the
  same focus outline as fields; floating list is a 24px `--radius-popover`
  surface with `shadow-popover`, chip-grey rounded-full rows (min 36px) and
  z-index above dialogs.
  Floating menu content keeps `p-2` inner padding so options never touch the
  popover edge.
- **Calendar fields:** `components/date-field.tsx` wraps `react-datepicker`
  with a hidden ISO input; displays `dd-MM-yyyy` and 24-hour `HH:mm` for
  datetimes. The input spans the full field pill with the calendar icon inside
  it. Calendar popups keep inner padding (`1.1rem 0.55rem 0.55rem`), extra room
  above the month header, and a gap from the input (no negative popper offset).
- **Hover cards:** rich hover details use `components/ui/hover-card.tsx`
  (Radix HoverCard portal) — white `--radius-popover` card, `shadow-modal`,
  `p-4`, `z-[60]`, portaled above tables/calendars so it never clips. Triggers
  are focusable and keep a `cursor-help` affordance. Reference pattern:
  `components/availability-claim.tsx` for claims and the calendar project chip.
  Never hand-roll absolute `group-hover:block` cards or native `title` for rich
  project details.
- **Numeric inputs:** controlled number fields keep a text draft while typing
  so backspace can clear them; never auto-clamp on each keystroke. Validate
  min/max/integer with a red field outline and disabled submit (no bulky
  per-row error text); the server validates again.
- **Dialogs:** `components/entity-modal.tsx` wraps shadcn `Dialog` for detail
  and add forms; destructive confirmations (`components/confirm-action.tsx`,
  `components/delete-project.tsx`) use shadcn `AlertDialog`. White 28px cards
  with `shadow-modal`, padded `p-6 sm:p-7`, a fixed header/close button with a
  scrollable body, and dropdown layers above the dialog. Destructive confirm is
  a red pill; no borders.
- **Dialog close button:** form/detail dialogs may keep the top-right X, but
  the title must always use `DialogTitle` (which reserves right padding) and
  never let the close button sit over text or controls. Destructive
  confirmation dialogs use the `AlertDialog` pattern (Cancel + red confirm,
  Escape closes) and have **no** X close button.
- **Badges:** `components/status-badge.tsx` and inline chips use shadcn
  `Badge` (pastel semantic fill + label, rounded-full, no decorative dots).
- **Buttons:** `components/ui/button.tsx` is the primary action primitive
  (`default` sky pill with black label, `secondary` chip grey, `ghost`,
  `destructive` red, `link`). Default height 40px, small 36px; icon actions
  use `.icon-action` (32px visual, 44px hit target). Every button has focus,
  active, hover and disabled states. Compatibility utility classes
  `.btn-primary`, `.btn-ghost`, `.btn-small`, `.btn-danger` remain tokens for
  links and modal triggers; do not layer them on `<Button>`.
- **Cards / tiles:** `components/ui/card.tsx` plus `.card`, `.card-flush`,
  `.tile` aliases share the same white 28px, level-1 shadow surface; no
  borders.
- **Toasts (`components/receipt.tsx`):** borderless pastel cards using the
  `--color-toast-*` tokens, white/70 rounded icon tile, decorative glyphs
  marked `aria-hidden`, 540 title and muted message.
- **Pagination:** chip-grey icon pills around `Page N of M`.
- **Shell:** 288px white left rail, no border, active row chip-grey pill with
  540 weight; canvas `#FAF9F9` main area with soft glow behind the top; top bar
  is canvas-coloured with pill search and chip sign-out, no hairline.
- **Status pills:** soft pastel fill + dark readable text; no decorative dot.
  Availability counts use (`2 free` green, `0 free` orange, `None free`
  orange, clash red, `Already in project` blue).
- **Confirm dialogs:** white 28px card, red confirm pill, grey cancel pill;
  Escape closes; destructive actions never fire from a bare button. Use the
  shared `AlertDialog` pattern (`ConfirmAction` / `DeleteProject`) with no
  top-right X button. Any modal that keeps an X close button must reserve space
  for it so it never overlaps the title or content.

Compatibility CSS classes in `app/globals.css`: `.card`, `.card-flush`, `.tile`,
`.glow-backdrop`, `.page-title`, `.card-title`, `.section-label`, `.muted`,
`.label`, `.input`, `.select`, `.btn-primary`, `.btn-ghost`, `.btn-small`,
`.btn-danger`, `.btn-outline-danger`, `.pill`, `.pill-active`, `.th`, `.td`,
`.badge`, `.link-quiet`, `.row-divide`.

## 6. Rules

- Pale sky `#9DD2FF` is for the primary action pill only, always with a black
  label — never white text on pale blue.
- Google Blue `#0B57D0` is for text links and focus; never a large surface fill.
- Secondary pills use chip grey `#F2F0F0`, never an outline.
- No borders or hairlines between rail, cards, tables and canvas; separation is
  tonal plus the two soft shadows above.
- Every interactive control is a pill; content cards stay in the 20–40px radius
  scale.
- Light display weights (320/350) for titles; medium 500–540 for small controls
  and card titles. No uppercase headings or tracked-out labels.
- No borders everywhere, no gradient washes, no glows except the single sky
  backdrop, no coloured left-border accents.
- **Component library:** use `components/ui/*` shadcn primitives for tables,
  forms, dropdowns, dialogs, badges and buttons; do not hand-roll new controls
  or native `<select>` elements.
- **Modal close button:** destructive confirmations use the shared
  `AlertDialog` pattern (`ConfirmAction`, `DeleteProject`) with Cancel + red
  confirm pills and no X close button. Form/detail `Dialog`s keep the X close
  button, and their title must use `DialogTitle` so the reserved right padding
  keeps the button from overlapping text; never place custom content under the
  close button.
- **Action placement:** every detail page keeps its page actions (edit,
  export, labels, delete) together in the header's top-right action group.
  Never float a delete button alone at the bottom or center of a detail page.
  Delete actions use the circular `.icon-action icon-action-danger` trash
  button; destructive confirmations stay in the shared alert dialog. Form
  submit/cancel actions stay in the form's bottom action row, and table row
  actions use the row-level icon action above the row click target.
- Status colours stay semantic; every text colour clears 4.5:1 on its surface.
- Focus is always visible: 2px Google-blue outline with 2px offset.

## 7. Anti-slop

- No decorative arrows except real direction/date separators (`→`).
- No interpunct decoration; `·` separates real fields only.
- No page eyebrow above the `<h1>`; `.section-label` is only for inner
  card/form groups, normal case, and never restates the page title.
- No cream/beige paper bands; the canvas is warm off-white `#FAF9F9`.
- No italic emphasis, sparkle/wand icons, numbered section markers, pulsing
  dots, scroll reveal animations or invented numbers.
- No stacked card grids meant to look designed; cards hold real records, forms
  or tools.
- No words like "quiet", "real" or "effortless" in UI copy.
