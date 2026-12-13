# LangPros ERP — Design System

Authoritative tokens and component classes live in `app/globals.css`. Product
truth lives in `PRODUCT.md`. This file records the visual world and the rules
that keep it coherent.

## 1. Look

Neutral surfaces, hairline structure, one small accent. The page is a cool
grey canvas (Metal); content sits on white cards with 16px corners, a 1px
Cinza edge and an almost invisible lift. Azul appears in small areas only —
one primary button, the active nav item, the active filter, links on hover.
Carbon carries all text.

Reference: `asharibook.vercel.app` design system (PikSpec extraction), adopted
2026-11-15. Palette replaced 2026-12-13 with Carbon / Azul / Metal / Cinza /
Onix. Structure comes from thin lines and space, not from shadows, colour
bands or decorative fills.

## 2. Tokens

| Token | Value | Role |
|---|---|---|
| `--color-page` | `#E6E6ED` (Metal) | Canvas, table head, chips |
| `--color-line` | `#DCDCDE` (Cinza) | Card edges, dividers |
| `--color-line-strong` | `#8E8B85` | Input and control edges (3.4:1) |
| `--color-soft` | `#DCDCDE` | Legacy alias of the line/surface grey |
| `--color-ink` | `#343434` (Carbon) | Text, headings |
| `--color-muted` | `#605D58` | Secondary text, labels, icons (5.3:1 on Metal, 6.6:1 on white) |
| `--color-onix` | `#A8A5A0` (Onix) | Disabled / decorative only, never text |
| `--color-brand` | `#005CFF` (Azul) | Primary button, active nav/filter, focus |
| `--color-brand-dark` | `#0046C7` | Primary hover |
| `--color-brand-soft` | `#E8F0FF` | Active nav fill, avatar fill |

Semantic: positive `#15803D`, negative `#D92D20`, warning `#B45309`.

Onix `#A8A5A0` is 2.4:1 on white — borders, disabled states and charts only,
never body text. Control edges use `--color-line-strong` so they clear 3:1.

## 3. Type

One family: Google Sans (400/500/600), loaded via `next/font` as
`--font-google-sans`. No display/body pairing.

- Page title: 32/40, semibold, tracking -0.035em
- Card title: 16/24, semibold, tracking -0.01em
- Body: 14/22.75 regular; supporting text 14 in `muted`
- Label: 13/19.5 medium
- Section label: 11/16 semibold, uppercase, tracking 0.10em, `muted`
- Table head: 12/16 medium, uppercase, tracking 0.06em, `muted`
- Small link: 13 medium, underlined, `muted`, azul on hover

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
`.btn-primary` (azul), `.btn-ghost` / `.btn-small` (translucent grey fill, ink
text), `.btn-danger` (red, confirm-only), `.pill` / `.pill-active`, `.th`, `.td`,
`.badge`, `.link-quiet`, `.row-divide`.

Destructive actions never fire from a bare button: `components/confirm-action.tsx`
wraps the server action in a native `<dialog>` (16px card, red confirm, grey
cancel, Escape and backdrop close).

## 6. Shell

- Sidebar 248px, white, hairline right edge; 36px nav rows at 13px (44px in
  the mobile strip), active row = `#E8F0FF` fill with azul text and icon.
- Top bar: white, hairline bottom, sticky; search is a 12px-radius field.
- Content: `max-w-6xl`, 16–32px gutters.

## 7. Rules

- Azul is an accent, not a surface: small fills only. Large azul areas are
  a regression.
- Structure from 1px lines and space; no colour bands, no grey page sections,
  no heavy shadows.
- One primary action per view; everything else uses the translucent grey fill.
- Every text colour clears 4.5:1 on its background; icons may use 3:1.
- Focus is always visible: 2px azul outline, 2px offset.
- Status colour stays semantic: available = green, checked out / in kit =
  azul, repair = amber, retired = muted grey.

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
- **No cream, beige or warm-paper backgrounds.** The canvas is `#E6E6ED` (Metal).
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
