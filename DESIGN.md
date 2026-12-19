# LangPros ERP — Design System

Authoritative tokens and component classes live in `app/globals.css`. Product
truth lives in `PRODUCT.md`. This file records the visual world and the rules
that keep it coherent.

## 1. Look

A warm off-white workspace with charcoal ink, a blue-violet accent and clear
operational colour. The page is the Off-White canvas `#F2EFEB`; content sits on
white cards with 16px corners, a 1px warm hairline edge and an almost invisible
lift. Tables carry a violet-tinted header band, faint warm zebra stripes and a
pale violet hover. Status is semantic and readable at a glance: green for
available / free / on-site, blue violet for checked out / confirmed / held /
own, burnt orange for prep / repair / low or zero availability, red for missing
/ short / clash / blocked, neutral grey for draft / completed / retired.
Cards stay flat: colour belongs to state and actions, never decorative
gradients, glows or coloured left-border accents.

Table cells are charcoal by default; muted is reserved for secondary metadata.
Status and availability always pair colour with a text label and a small dot on
pills, so colour is never the only cue.

Palette source: the supplied brand palette — Glare `#D9FF03`, Orange `#FD572A`,
Blue Violet `#695AC6`, Black `#000000`, Charcoal `#201F1F`, Gray `#A6A8AB` and
Off-White `#F2EFEB` — adapted to accessible tokens below. Glare is a highlighter
accent only (text selection, `::selection`), never a surface or status fill;
Orange informs the burnt-orange warning token; Gray is limited to borders and
disabled surfaces, never body text.

Reference point: `asharibook.vercel.app` design system (PikSpec extraction),
adopted 2026-11-15; warm palette and semantic table pills adopted 2026-12-20.
Structure still comes from thin lines and space, not heavy shadows or
decorative colour bands.

## 2. Tokens

| Token | Value | Role |
|---|---|---|
| `--color-page` | `#F2EFEB` | Warm Off-White canvas, table head `bg-page` chips |
| `--color-line` | `#DFDAD2` | Borders, dividers, control edges |
| `--color-soft` | `#EAE6DF` | Warm grey surface, disabled/hover fills |
| `--color-ink` | `#201F1F` | Charcoal text, headings, table cells |
| `--color-muted` | `#62636A` | Secondary text, labels, icons (5.2:1 on canvas, 6:1 on white) |
| `--color-brand` | `#695AC6` | Blue Violet: primary button, active nav/filter, links, focus |
| `--color-brand-dark` | `#5445AE` | Primary hover |
| `--color-brand-soft` | `#EEEAFB` | Active nav fill, info pills, avatar fill |
| `--color-glare` | `#D9FF03` | Highlighter accent: text selection only |
| `--color-positive` | `#15803D` | Available / free / on-site text and dots |
| `--color-positive-soft` | `#DCFCE7` | Available / free / on-site pills |
| `--color-warning` | `#B54708` | Prep / repair / warning / zero-free text and dots |
| `--color-warning-soft` | `#FFEFD8` | Warning / zero-free / repair pills |
| `--color-negative` | `#B42318` | Missing / short / clash / blocked text and dots |
| `--color-negative-dark` | `#8F1B13` | Danger hover |
| `--color-negative-soft` | `#FDE8E5` | Missing / short / clash / blocked pills |
| `--color-table-head` | `#ECE9F7` | Violet-tinted table header band |
| `--color-table-head-ink` | `#4A3FA5` | Table header labels (6.9:1 on the band) |
| `--color-table-line` | `#DFDAD2` | Row dividers and header edge |
| `--color-row-hover` | `#F5F2FC` | Pale violet row hover |
| `--color-row-stripe` | `#FAF8F4` | Faint even-row stripe on table bodies |

Status is semantic: available / free / on-site = green (`positive`), checked
out / confirmed / committed / own = blue violet (`brand`), prep / repair /
shortage / zero-free = burnt orange (`warning`), missing / clash / negative =
red (`negative`), draft / completed / retired / neutral = warm neutral
(`page`/`soft` + `muted`). Use the tokens (`text-positive`, `bg-negative-soft`,
…); never raw Tailwind palette classes.

Never use `--color-muted` for the warm hairline `--color-line` or vice versa;
contrast only applies to text, not borders. Glare (`#D9FF03`) is not a pill or
button fill.

## 3. Type

One family: Google Sans (400/500/600), loaded via `next/font` as
`--font-google-sans`. No display/body pairing.

- Page title: 32/40, semibold, tracking -0.035em
- Card title: 16/24, semibold, tracking -0.01em
- Body: 14/22.75 regular; supporting text 14 in `muted`
- Label: 13/19.5 medium
- Section label: 11/16 semibold, uppercase, tracking 0.10em, `muted`
- Table head: 11/16 semibold, uppercase, tracking 0.08em,
  `--color-table-head-ink` on the `--color-table-head` band
- Small link: 13 medium, underlined, `muted`, brand on hover; job IDs are mono
  brand blue

## 4. Shape and elevation

- Cards 16px, buttons and inputs 12px, small buttons and chips 10px, badges are
  pills (`rounded-full`).
- Controls are tall: buttons and inputs 44px; small buttons 36px; chips 32px.
- Card lift: `0 4px 24px rgba(0,0,0,0.024)`; primary button: `0 1px 2px
  rgba(16,24,40,0.06)`. No other shadows.
- Spacing sits on a 4px grid; the rhythm is airy (20–24px card padding, 32–40px
  page top padding).

## 5. Components (`app/globals.css`)

`.card` (padded surface), `.card-flush` (full-bleed table surface), `.tile`
(stat cell), `.page-title`, `.card-title`, `.section-label`, `.label`, `.input`,
`.btn-primary` (blue violet), `.btn-ghost` / `.btn-small` (warm translucent grey
fill, ink text), `.btn-danger` (red, confirm-only), `.pill` / `.pill-active`,
`.th`, `.td`, `.badge`, `.link-quiet`, `.row-divide`.

Tables: every data table uses `.th` (violet header band, uppercase label) and
`.td` (charcoal text, `py-2.5`), with `tbody.row-divide` for 1px
`--color-table-line` separators, a faint even-row warm stripe and a pale
violet hover. Neutral chips use `bg-page text-muted` (or `bg-soft`); semantic
pills use the status tokens above. In tables a status or availability cell is
a labelled pill with a 6px dot, never colour alone. Add gear example: green
`2 free` pill when > 0, orange `0 free` pill when none, with muted `1 on JOB-…`
lines below; each job ID is a mono brand link with a dotted underline and a
hover title carrying the project name and load dates. A clash is a red `On
JOB-…` pill; `Already in project` is a blue-violet info pill; `None free` is an
orange warning pill.

Pagination uses `components/pagination.tsx` (`Pagination`): warm grey icon
buttons for first / previous / next / last page around the `Page N of M` count.

Every dropdown uses `components/select-menu.tsx` (`SelectMenu`), never a
native `<select>`. It renders the `.input` pill button with a chevron and an
in-app listbox (grouped options supported), holding the value in a hidden
input so server actions read it like a form field.

Dropdown width: give the trigger a readable width (at least ~10rem, wider for
longer values) and let the open list be at least as wide as the trigger and at
least 12rem, growing to fit its longest option up to 24rem (or the viewport);
longer labels wrap, never clip.

The filter disclosure is an icon-only `.btn-small` sized to the inputs
(`min-h-11 w-11`, funnel glyph, `aria-label`/`title` naming the action).

The exact-match switch is a 20px pill track with a 16px white knob: brand violet
fill when on, `rgba(166,168,171,0.3)` when off, 14px muted label to its right.

Destructive actions never fire from a bare button: `components/confirm-action.tsx`
wraps the server action in a native `<dialog>` (16px card, red confirm, grey
cancel, Escape and backdrop close).

## 6. Shell

- Sidebar 248px, white, warm hairline right edge; 36px nav rows at 13px (44px
  in the mobile strip), active row = `#EEEAFB` fill with brand text and icon.
- Top bar: white, warm hairline bottom, sticky; search is a 12px-radius field.
- Content: `max-w-6xl`, 16–32px gutters.

## 7. Rules

- Blue violet is the accent, not a page fill: small fills and status pills
  only. Large violet areas are a regression.
- The canvas is warm Off-White `#F2EFEB`; do not layer extra cream/beige bands
  or gradient washes over it.
- Structure from 1px lines and space; no decorative colour bands or gradients —
  the only colour band is the shared `.th` table header tint.
- One primary action per view; everything else uses the warm translucent grey
  fill.
- Every text colour clears 4.5:1 on its background; icons may use 3:1.
- Focus is always visible: 2px blue-violet outline, 2px offset.
- Glare `#D9FF03` highlights selected text only; never use it for buttons,
  badges, table rows or large fills.
- Status colour stays semantic: available/free = green, checked out / confirmed
  / held / own = blue violet, prep / repair / shortage / zero-free = burnt
  orange, missing / short / clash = red, draft / completed / retired = neutral.

## 8. Anti-slop

Tells that make an interface read as generated rather than designed. None
belong here; reject them in review.

- **No decorative arrows.** A button says what it does. `→` is allowed only as
  a real value separator (a date range) or a link that moves in that direction
  ("Older →").
- **No interpunct decoration.** `·` separates real fields (client · event ·
  date). Never use it to group words in a heading.
- **One eyebrow per page.** `.section-label` names the area ("Inventory",
  "Projects") and never restates the page title.
- **The canvas is the named Off-White `#F2EFEB`.** No extra cream, beige or
  warm-paper gradient bands; do not layer competing warm cards on it.
- **No italic emphasis.** Italics are only for a quoted note or an aside, never
  for one word in a heading.
- **No sparkle, wand or "AI" icons.** Success is a check, danger is `!`.
- **Cards group real objects.** A card holds a record, a form or a tool. Never
  build a page as a stack of cards to look designed.
- **No numbered section markers** unless the content is a real sequence
  (steps, ranked list, invoice lines).
- **No pulsing colour dots.** Motion is for loading skeletons only; status dots
  are static and semantic.
- **No glows, gradient washes, blur blobs or coloured left-border accents.**
  Structure comes from 1px `--color-line` and space.
- **No made-up numbers.** Every stat, count and percentage is read from the
  database; an empty state says so rather than inventing a figure.
- **No two-word headlines.** Headings are noun phrases naming the real object
  ("Assets", "Projects in October"), not punchlines.
- **No scroll-fade or reveal animations.** Content is present on load.
- **No "quiet", "real" or "effortless" brand words** in UI copy. Say what the
  thing is.

If a section exists only to look designed, delete it.
