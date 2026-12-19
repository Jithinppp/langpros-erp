# LangPros ERP — Design System

Authoritative tokens and component classes live in `app/globals.css`. Product
truth lives in `PRODUCT.md`. This file records the visual world and the rules
that keep it coherent.

## 1. Look

A clean, clear, vibrant workspace: light gray canvas, white surfaces without
hairline boxes, dark ink type, violet action colour and pastel semantic pills.
The page canvas is `#F3F3F7`; cards and panels are plain white with 16px
corners and a soft low-opacity lift, not outlines. Tables are minimal: muted
uppercase column labels on white, ink cells, whitespace and row spacing. No
table header band, no zebra stripes, no row hover fill, no grid lines. Colour
belongs to actions, status pills and small avatars.

Status pills follow the supplied status-badge boards: soft pastel fill, dark
readable coloured text and a small solid dot (the filled-tag / outline-tag
family), with green for available / free / on-site, blue for checked out /
confirmed / own / info, orange for prep / repair / zero availability, coral-red
for missing / short / clash / negative, and neutral gray for draft / completed
/ retired. The solid high-emphasis accent colours from the second board are
the source for those fills and dots; the UI uses the accessible pastel
surface + dark text variant throughout (no white-on-bright small pills).

Design inspiration: the three supplied boards —
- **Type / palette:** "Clean, clear, and vibrant interface" — `#F3F3F7`,
  `#EEECF9`, `#7055F6`, `#2C293D`, `#D94326`, `#FFA900`, `#A4B946`, `#61D1AB`,
  `#4CA1B3`, `#5A8CF2`, `#BF5AF2`, `#F25A8C`, with Lufga Regular / Medium /
  Bold. The UI keeps Google Sans, a comparable geometric grotesque; replace
  at `--font-google-sans` only if licensed Lufga files are added.
- **Soft status badges:** Approved (pastel green + green icon, dark text),
  Verifying (pastel blue + blue icon), Paused (pastel gray + gray icon), Rejected
  (pastel coral + red-orange icon).
- **Status tags:** Paid (green), Declined (red), Pending (gray), Refunded
  (orange), blue outline category tags, Offline (pastel red dot) / Online
  (pastel green dot), and neutral white tags.

The generic tokens adapt those hues for 4.5:1 text contrast: green
`#D7F5DA` / `#146C2E`, blue `#E4EAFF` / `#2F5FE0`, orange `#FFE8D6` / `#9A4300`,
coral-red `#FCE7E7` / `#B3261E`, gray `#F3F3F7` / `#5C5970`. Primary action
violet is `#684CEC` (adapted from `#7055F6` so text clears 4.5:1 on the
lavender `#EEECF9` soft fill). `#A4B946`, `#4CA1B3`, `#5A8CF2`, `#F25A8C` and
the exact saturated hues power the project/calendar colour rotation.

Reference point: `asharibook.vercel.app` design system (PikSpec extraction),
adopted 2026-11-15; minimalist borderless surfaces, vibrant reference palette
and status-badge language adopted 2026-12-20.

## 2. Tokens

| Token | Value | Role |
|---|---|---|
| `--color-page` | `#F3F3F7` | Light gray canvas, neutral page chips |
| `--color-soft` | `#EEECF9` | Soft lavender surface: fields, ghost buttons, chips |
| `--color-soft-hover` | `#E2DFF2` | Soft-control hover |
| `--color-line` | `transparent` | Legacy border utility neutralised: no hairlines |
| `--color-ink` | `#2C293D` | Dark ink text, headings, table cells |
| `--color-muted` | `#5C5970` | Secondary text, labels, icons (6.1:1 on canvas) |
| `--color-brand` | `#684CEC` | Violet action: primary button, active nav/filter, links, focus |
| `--color-brand-dark` | `#573BD4` | Primary hover / pressed |
| `--color-brand-soft` | `#EEECF9` | Active nav fill, selected UI fills, avatar fill |
| `--color-info` | `#2F5FE0` | Checked out / confirmed / held / own / info text and dots |
| `--color-info-soft` | `#E4EAFF` | Blue verified/info pills and category tags |
| `--color-positive` | `#146C2E` | Available / free / on-site text and dots |
| `--color-positive-soft` | `#D7F5DA` | Approved-style pastel green pills |
| `--color-warning` | `#9A4300` | Repair / warning / zero-free / prep text and dots |
| `--color-warning-soft` | `#FFE8D6` | Pending/refunded-style pastel orange pills |
| `--color-negative` | `#B3261E` | Missing / short / clash / blocked text and dots |
| `--color-negative-dark` | `#8F1B13` | Danger hover |
| `--color-negative-soft` | `#FCE7E7` | Rejected/offline-style pastel coral-red pills |
| `--color-row-hover` | `transparent` | Table row hover intentionally removed |
| `--color-row-stripe` | `transparent` | Table zebra intentionally removed |
| text selection | `#D7F5DA` on `#2C293D` | Pastel green highlighter, dark ink |

Status is semantic: available / free / on-site = green (`positive`), checked
out / confirmed / committed / own = blue (`info`), prep / repair / warning /
zero-free / shortage = orange (`warning`), missing / clash / negative =
coral-red (`negative`), draft / completed / retired = neutral soft + muted.
Use the tokens (`text-positive`, `bg-negative-soft`, …); never raw Tailwind
palette classes.

Do not reintroduce `border-line` hairlines or table hover/zebra fills without
a specific reason. `--color-line` is transparent so legacy border utilities are
inert; new surfaces separate by background and spacing.

## 3. Type

One family: Google Sans (400/500/600), loaded via `next/font` as
`--font-google-sans`, geometric grotesque with the reference's clear bold
hierarchy. No display/body pairing. If licensed Lufga Regular / Medium / Bold
files are added later, swap at this token only.

- Page title: 32/40, bold, tracking -0.04em
- Card title: 16/24, semibold, tracking -0.01em
- Body: 14/22.75 regular; supporting text 14 in `muted`
- Label: 13/19.5 medium
- Section label: 11/16 semibold, uppercase, tracking 0.10em, `muted`
- Table head: 11/16 semibold, uppercase, tracking 0.08em, `muted` on white
- Small link: 13 medium, underlined, brand on hover; job IDs are mono brand

## 4. Shape and elevation

- Cards 16px, buttons and inputs 12px, small buttons and chips 10px, badges are
  pills (`rounded-full`).
- Controls are tall: buttons and inputs 44px; small buttons 36px; chips 32px.
- Card lift: `0 2px 12px rgba(44,41,61,0.05)`; primary button: `0 1px 2px
  rgba(44,41,61,0.06)`. No other shadows.
- Spacing sits on a 4px grid; the rhythm is airy (20–24px card padding, 32–40px
  page top padding).

## 5. Components (`app/globals.css`)

`.card` (plain white padded surface, no border), `.card-flush` (white
full-bleed table surface, no border), `.tile` (white stat cell, no border),
`.page-title`, `.card-title`, `.section-label`, `.label`, `.input` (soft
lavender fill, no border; white on focus), `.btn-primary` (violet),
`.btn-ghost` / `.btn-small` / `.pill` (soft lavender fill, ink text),
`.btn-danger` (red, confirm-only), `.pill-active`, `.th`, `.td`, `.badge`,
`.link-quiet`, `.row-divide`.

Tables: every data table uses `.th` (muted uppercase label, transparent
background, no rule) and `.td` (ink text, `py-2.5`), with `tbody.row-divide`
for spacing only — no dividers, no zebra stripes, no header band, no hover fill.
Neutral chips use `bg-page text-muted` (or `bg-soft`); semantic pills use the
status tokens above. In tables a status or availability cell is a labelled pill
with a 6px dot, never colour alone. Add gear example: pastel green `2 free`
pill when > 0, pastel orange `0 free` pill when none, with muted `1 on JOB-…`
lines below; each job ID is a mono violet link with a dotted underline and a
hover title carrying the project name and load dates. A clash is a coral-red
`On JOB-…` pill; `Already in project` is a pastel blue info pill; `None free`
is a pastel orange warning pill.

Toasts (`components/receipt.tsx`): one floating pastel card, 22px corners, no
border or gradient; a white/70 rounded 14px icon tile with a coloured outline
glyph, bold ink title, muted message and a quiet X with a soft tinted hover.
Success = `#DFF6E9` with `#1FC75A` glyph; warning/removal = `#FFF3DF` with
`#F5A623`; error = `#FCE9E6` with `#F04438`. Glyphs are action-specific
(double-check for saved, plus/user for additions, minus/trash/user-minus for
removals, prohibition circle for errors); success and warning stay readable
without colour alone.

Pagination uses `components/pagination.tsx` (`Pagination`): soft lavender icon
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

The exact-match switch is a 20px pill track with a 16px white knob: violet fill
when on, soft lavender when off, 14px muted label to its right.

Destructive actions never fire from a bare button: `components/confirm-action.tsx`
wraps the server action in a native `<dialog>` (16px card, red confirm, grey
cancel, Escape and backdrop close).

## 6. Shell

- Sidebar 248px, white, no visible border; 36px nav rows at 13px (44px in the
  mobile strip), active row = `#EEECF9` fill with violet text/icon.
- Top bar: white, no visible border, sticky; search is a 12px-radius soft
  lavender field.
- Content: `max-w-6xl`, 16–32px gutters.

## 7. Rules

- Violet is the action accent: small fills only; large violet areas are a
  regression (the calendar colour rotation uses the wider board palette).
- The canvas is `#F3F3F7`; surfaces are white or soft lavender `#EEECF9`. No
  borders everywhere, no cream/beige bands, no gradients.
- Minimal tables: no colored header band, no column background fills, no row
  separators, no zebra stripes and no row hover fills. Whitespace does the
  separating.
- One primary action per view; everything else uses the soft lavender fill.
- Every text colour clears 4.5:1 on its background; icons may use 3:1.
- Focus is always visible: 2px violet outline, 2px offset.
- Text selection is pastel green `#D7F5DA` with ink `#2C293D`.
- Status colour stays semantic: available/free = green, checked out / confirmed
  / held / own = blue, prep / repair / warning / zero-free = orange, missing /
  short / clash = coral-red, draft / completed / retired = neutral.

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
- **No cream, beige or warm-paper bands.** Canvas is `#F3F3F7`, surfaces are
  white or `#EEECF9`.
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
  Structure comes from surfaces and space, not outlines or decoration.
- **No made-up numbers.** Every stat, count and percentage is read from the
  database; an empty state says so rather than inventing a figure.
- **No two-word headlines.** Headings are noun phrases naming the real object
  ("Assets", "Projects in October"), not punchlines.
- **No scroll-fade or reveal animations.** Content is present on load.
- **No "quiet", "real" or "effortless" brand words** in UI copy. Say what the
  thing is.

If a section exists only to look designed, delete it.
