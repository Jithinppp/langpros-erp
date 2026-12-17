# LangPros ERP — Design System

Authoritative tokens and component classes live in `app/globals.css`. Product
truth lives in `PRODUCT.md`. This file records the visual world and the rules
that keep it coherent.

## 1. Look

Quiet neutral surfaces, hairline structure, one small accent. The page is a
cool off-white canvas; content sits on white cards with 16px corners, a 1px
`#ECECF2` edge and an almost invisible lift. Most of the page is white and
off-white; blue appears in small areas only — one primary button, the active nav
item, the active filter, links on hover.

Reference: `asharibook.vercel.app` design system (PikSpec extraction), adopted
2026-11-15. Structure comes from thin lines and space, not from shadows, colour
bands or decorative fills.

## 2. Tokens

| Token | Value | Role |
|---|---|---|
| `--color-page` | `#F5F5F7` | Canvas, table head, chips |
| `--color-line` | `#ECECF2` | Borders, dividers, control edges |
| `--color-soft` | `#ECECF2` | Legacy alias of the line/surface grey |
| `--color-ink` | `#1D1D1F` | Text, headings |
| `--color-muted` | `#686B82` | Secondary text, labels, icons (5.2:1 on white) |
| `--color-brand` | `#007CFF` | Primary button, active nav/filter, focus |
| `--color-brand-dark` | `#0063D6` | Primary hover |
| `--color-brand-soft` | `#E6F2FF` | Active nav fill, avatar fill |

Semantic (Tailwind 700 text/fill, 50 soft): positive `#047857` on
`#ECFDF5`, negative `#DC2626` on `#FEF2F2`, warning `#B45309` on
`#FFFBEB`. Use the tokens (`text-positive`, `bg-negative-soft`, …); never
raw `emerald-*` / `amber-*` / `red-*` classes.

Do not use `#9497A9` for text — it is 2.9:1 on white. It is a border/icon grey.

## 3. Type

One family: Google Sans (400/500/600), loaded via `next/font` as
`--font-google-sans`. No display/body pairing.

- Page title: 32/40, semibold, tracking -0.035em
- Card title: 16/24, semibold, tracking -0.01em
- Body: 14/22.75 regular; supporting text 14 in `muted`
- Label: 13/19.5 medium
- Section label: 11/16 semibold, uppercase, tracking 0.10em, `muted`
- Table head: 12/16 medium, sentence case, `muted` on white
- Small link: 13 medium, underlined, `muted`, purple on hover

## 4. Shape and elevation

- Cards 16px, buttons and inputs 12px, small buttons and chips 10px, badges 4px.
- Controls are tall: buttons and inputs 44px; small buttons 36px; chips 32px.
- Card lift: `0 4px 24px rgba(0,0,0,0.024)`; primary button: `0 1px 2px
  rgba(16,24,40,0.06)`. No other shadows.
- Spacing sits on a 4px grid; the rhythm is airy (20–24px card padding, 32–40px
  page top padding).

## 5. Components (`app/globals.css`)

`.card` (padded surface), `.card-flush` (full-bleed table surface), `.tile`
(stat cell), `.page-title`, `.card-title`, `.section-label`, `.label`, `.input`,
`.btn-primary` (purple), `.btn-ghost` / `.btn-small` (translucent grey fill, ink
text), `.btn-danger` (red, confirm-only), `.pill` / `.pill-active`, `.th`, `.td`,
`.badge`, `.link-quiet`, `.row-divide`.

Pagination uses `components/pagination.tsx` (`Pagination`): icon buttons for
first / previous / next / last page around the `Page N of M` count.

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

The exact-match switch is a 20px pill track with a 16px white knob: brand
fill when on, `muted/30` when off, 14px muted label to its right.

Destructive actions never fire from a bare button: `components/confirm-action.tsx`
wraps the server action in a native `<dialog>` (16px card, red confirm, grey
cancel, Escape and backdrop close).

## 6. Shell

- Sidebar 248px, white, hairline right edge; 36px nav rows at 13px (44px in
  the mobile strip), active row = `#E6F2FF` fill with blue text and icon.
- Top bar: white, hairline bottom, sticky; search is a 12px-radius field.
- Content: `max-w-6xl`, 16–32px gutters.

## 7. Rules

- Blue is an accent, not a surface: small fills only. Large blue areas are a
  regression.
- Structure from 1px lines and space; no colour bands, no grey page sections,
  no heavy shadows.
- One primary action per view; everything else uses the translucent grey fill.
- Every text colour clears 4.5:1 on its background; icons may use 3:1.
- Focus is always visible: 2px blue outline, 2px offset.
- Status colour stays semantic: available = green, checked out / in kit =
  blue, repair = amber, retired = muted grey.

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
- **No cream, beige or warm-paper backgrounds.** The canvas is `#F5F5F7`.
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
