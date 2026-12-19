# LangPros ERP — Design System

Authoritative tokens and component classes live in `app/globals.css`. Product
truth lives in `PRODUCT.md`. This file records the visual world and the rules
that keep it coherent.

## 1. Look

A crisp light-gray workspace with dark navy ink, saturated ultramarine action
colour and clear operational accents. The page is Light Gray `#F9FAFB`;
content sits on white cards with 16px corners, a 1px Gray `#D0D5DD` edge and an
almost invisible lift. Tables carry a bold Ultramarine `#5260FE` header band
with white uppercase labels, light zebra rows and a pale lavender hover.
Status is semantic and readable at a glance: Pastel Green `#BEFBB6` for
available / free / on-site, Ultramarine for checked out / confirmed / info /
links, Pinkish Purple `#C871FD` for prep (and text selection), Red-Orange
`#FE7C52` family for repair / warning / low or zero availability, red for
missing / short / clash / blocked, and neutral gray for draft / completed /
retired. Cards stay flat: colour belongs to state, tabular data and actions —
never decorative gradients, glows or coloured left-border accents.

Table cells are dark navy ink by default; muted gray is reserved for secondary
metadata. Status and availability always pair colour with a text label and a
small dot on pills, so colour is never the only cue.

Design inspiration: the supplied type/palette board — Ultramarine Blue
`#5260FE`, Pastel Green `#BEFBB6`, Light gray `#F9FAFB`, Gray `#D0D5DD`,
Red-Orange `#FE7C52` and Pinkish Purple `#C871FD`, with a bold geometric
grotesque hierarchy on generous rounded panels. The UI keeps the existing
Google Sans family and maps those colours to accessible tokens: the exact
Ultramarine drives the table header band and primary hover, Pastel Green is
the positive surface, Pinkish Purple is the selection highlight / prep accent,
and the Red-Orange family becomes warning text and soft coral pills. Light
gray and gray replace warm paper tones.

Reference point: `asharibook.vercel.app` design system (PikSpec extraction),
adopted 2026-11-15; colour-block table band and pastel semantic pills adopted
2026-12-20 from the supplied board. Structure still comes from thin lines and
space, not heavy shadows or decorative gradients.

## 2. Tokens

| Token | Value | Role |
|---|---|---|
| `--color-page` | `#F9FAFB` | Light gray canvas, neutral chips, table stripe |
| `--color-line` | `#D0D5DD` | Gray borders, dividers, control edges |
| `--color-soft` | `#EEF1F6` | Soft gray surface, ghost buttons, disabled fills |
| `--color-ink` | `#0F172A` | Dark navy text, headings, table cells |
| `--color-muted` | `#5B6475` | Secondary text, labels, icons (5.7:1 on canvas) |
| `--color-brand` | `#4F5CF5` | Ultramarine action: primary button, active nav/filter, links, focus |
| `--color-brand-dark` | `#3F4CE3` | Primary hover / pressed |
| `--color-brand-soft` | `#F1F3FF` | Active nav fill, info pills, avatar fill |
| `--color-purple` | `#C871FD` | Pinkish Purple status dot/accent |
| `--color-purple-soft` | `#F4E7FF` | Prep status pill |
| `--color-purple-ink` | `#6B21A8` | Prep status text/dot (7.2:1 on its pill) |
| `--color-positive` | `#0B3D1F` | Available / free / on-site text and dots |
| `--color-positive-soft` | `#BEFBB6` | Exact Pastel Green: available / free / on-site pills |
| `--color-warning` | `#9A3412` | Repair / warning / zero-free text and dots (Red-Orange family) |
| `--color-warning-soft` | `#FFE4D9` | Repair / warning / zero-free pills |
| `--color-negative` | `#B42318` | Missing / short / clash / blocked text and dots |
| `--color-negative-dark` | `#8F1B13` | Danger hover |
| `--color-negative-soft` | `#FDE8E5` | Missing / short / clash / blocked pills |
| `--color-table-head` | `#5260FE` | Bold Ultramarine table header band |
| `--color-table-head-ink` | `#FFFFFF` | Table header labels (4.7:1 on the band) |
| `--color-table-line` | `#D0D5DD` | Row dividers and header edge |
| `--color-row-hover` | `#F5F0FF` | Pale pinkish-lavender row hover |
| `--color-row-stripe` | `#F9FAFB` | Faint even-row stripe on table bodies |

Status is semantic: available / free / on-site = Pastel Green (`positive`),
checked out / confirmed / committed / own = Ultramarine (`brand`), prep =
Pinkish Purple (`purple`), repair / warning / zero-free / shortage =
Red-Orange family (`warning`), missing / clash / negative = red (`negative`),
draft / completed / retired / neutral = gray (`page`/`soft` + `muted`). Use
the tokens (`text-positive`, `bg-negative-soft`, …); never raw Tailwind palette
classes.

Do not use `--color-line` for body text or `--color-muted` for borders. The
table head band is the one large saturated fill in the app; keep ultramarine
as an accent everywhere else.

## 3. Type

One family: Google Sans (400/500/600), loaded via `next/font` as
`--font-google-sans`, a geometric grotesque that carries the reference's bold
editorial hierarchy. No display/body pairing. If the supplied Stabil Grotesk
files are licensed and added later, swap it at this token only.

- Page title: 32/40, bold, tracking -0.04em
- Card title: 16/24, semibold, tracking -0.01em
- Body: 14/22.75 regular; supporting text 14 in `muted`
- Label: 13/19.5 medium
- Section label: 11/16 semibold, uppercase, tracking 0.10em, `muted`
- Table head: 11/16 semibold, uppercase, tracking 0.08em, white on the
  Ultramarine band
- Small link: 13 medium, underlined, brand on hover; job IDs are mono brand

## 4. Shape and elevation

- Cards 16px, buttons and inputs 12px, small buttons and chips 10px, badges are
  pills (`rounded-full`).
- Controls are tall: buttons and inputs 44px; small buttons 36px; chips 32px.
- Card lift: `0 4px 24px rgba(0,0,0,0.024)`; primary button: `0 1px 2px
  rgba(16,24,40,0.06)`. No other shadows.
- Spacing sits on a 4px grid; the rhythm is airy (20–24px card padding, 32–40px
  page top padding).

## 5. Components (`app/globals.css`)

`.card` (padded surface), `.card-flush` (full-bleed table surface),
`.page-title`, `.card-title`, `.section-label`, `.label`, `.input`,
`.btn-primary` (ultramarine), `.btn-ghost` / `.btn-small` (soft gray fill, ink
text), `.btn-danger` (red, confirm-only), `.pill` / `.pill-active`, `.th`, `.td`,
`.badge`, `.link-quiet`, `.row-divide`.

Tables: every data table uses `.th` (solid Ultramarine band, white uppercase
label) and `.td` (dark navy text, `py-2.5`), with `tbody.row-divide` for 1px
`--color-table-line` separators, a faint Light Gray even-row stripe and a pale
lavender hover. Neutral chips use `bg-page text-muted` (or `bg-soft`); semantic
pills use the status tokens above. In tables a status or availability cell is
a labelled pill with a 6px dot, never colour alone. Add gear example: Pastel
Green `2 free` pill when > 0, coral `0 free` pill when none, with muted `1 on
JOB-…` lines below; each job ID is a mono ultramarine link with a dotted
underline and a hover title carrying the project name and load dates. A clash
is a red `On JOB-…` pill; `Already in project` is an ultramarine info pill;
`None free` is a coral warning pill.

Dashboard summaries use `components/stat-strip.tsx` (`StatStrip`): one
connected hairline-divided panel, not a grid of floating metric cards.

Pagination uses `components/pagination.tsx` (`Pagination`): soft gray icon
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

The exact-match switch is a 20px pill track with a 16px white knob: ultramarine
fill when on, Gray `#D0D5DD` when off, 14px muted label to its right.

Destructive actions never fire from a bare button: `components/confirm-action.tsx`
wraps the server action in a native `<dialog>` (16px card, red confirm, grey
cancel, Escape and backdrop close).

## 6. Shell

- Sidebar 248px, white, Gray hairline right edge; 36px nav rows at 13px (44px
  in the mobile strip), active row = `#F1F3FF` fill with ultramarine text/icon.
- Top bar: white, Gray hairline bottom, sticky; search is a 12px-radius field.
- Content: `max-w-6xl`, 16–32px gutters.

## 7. Rules

- Ultramarine is the action accent; apart from the thin table header band it
  appears as small fills only. Large ultramarine areas are a regression.
- The canvas is Light Gray `#F9FAFB`; cards are white with Gray `#D0D5DD`
  hairlines. Do not layer extra warm-paper or colored bands.
- Structure from 1px lines and space; no decorative colour bands or gradients —
  the shared `.th` header band is the only saturated bar.
- One primary action per view; everything else uses the soft gray fill.
- Every text colour clears 4.5:1 on its background; icons may use 3:1.
- Focus is always visible: 2px ultramarine outline, 2px offset.
- Text selection is Pinkish Purple `#C871FD` with navy ink.
- Status colour stays semantic: available/free = Pastel Green, checked out /
  confirmed / held / own = ultramarine, prep = Pinkish Purple, repair / warning
  / zero-free = coral/Red-Orange family, missing / short / clash = red, draft /
  completed / retired = gray.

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
- **The canvas is Light Gray `#F9FAFB`.** No cream, beige or warm-paper bands;
  no gradient washes on cards or table bands.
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
