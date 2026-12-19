# LangPros ERP — Design System

Authoritative tokens and component classes live in `app/globals.css`. Product
truth lives in `PRODUCT.md`. This file records the visual world and the rules
that keep it coherent.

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
no header band, no zebra stripes, no row dividers, no table hover fills.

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
| `--color-row-hover` | `transparent` | Table hover intentionally removed |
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
- Card title: 15/20, weight 540
- Body: 15/20, weight 400; supporting copy 14/20 in `muted`
- Button: 14/20, weight 500
- Label: 13/17, weight 400; strong label 13/17 weight 540
- Section/rail group label: 13/17, weight 400, `muted` — sentence case, no
  uppercase or tracking
- Table head: 13/17, weight 500, `muted`, sentence case
- Table cell: 14/20, weight 400, `ink`, tabular numerals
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

## 5. Components (`app/globals.css`)

`.card` (white 28px surface, level-1 shadow), `.card-flush` (white table
surface, no border), `.tile` (white stat surface, no border), `.glow-backdrop`
(radial `#C2E2FD` glow), `.page-title`, `.card-title`, `.section-label`,
`.muted`, `.label`, `.input` (white full pill, level-2 shadow, no border;
focus stays visible), `.select`, `.btn-primary` (sky `#9DD2FF` pill with
**black** label), `.btn-ghost` / `.btn-small` / `.pill` (chip-grey pills with
black/ink labels), `.pill-active` (sky pill), `.btn-danger` (red pill),
`.btn-outline-danger` (soft red pill, no outline), `.th`, `.td`, `.badge`,
`.link-quiet`, `.row-divide`.

- **Shell:** 288px white left rail, no border, active row chip-grey pill with
  540 weight; canvas `#FAF9F9` main area with soft glow behind the top; top bar
  is canvas-coloured with pill search and chip sign-out, no hairline.
- **Tables:** `.th` muted sentence-case labels on transparent; `.td` ink;
  `tbody.row-divide` is spacing only — no dividers, zebra stripes, header band
  or hover fill. Availability counts use pastel semantic pills with dots
  (`2 free` green, `0 free` orange, `None free` orange, clash red, `Already in
  project` blue).
- **Status pills:** soft pastel fill + dark readable text + 6px dot; never
  colour alone.
- **Toasts (`components/receipt.tsx`):** borderless 22px pastel cards with a
  white/70 rounded icon tile, coloured outline glyph, bold title and muted
  message: success `#DFF6E9` / `#1FC75A`, warning `#FFF3DF` / `#F5A623`, error
  `#FCE9E6` / `#F04438`.
- **Pagination:** chip-grey icon pills around `Page N of M`.
- **Dropdowns:** always `components/select-menu.tsx`, full-pill trigger and a
  floating white list with level-2 shadow; never a native `<select>`.
- **Confirm dialogs:** native `<dialog>`, white 28px card, red confirm pill,
  grey cancel pill; Escape/backdrop close. Destructive actions never fire from
  a bare button.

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
- Status colours stay semantic; every text colour clears 4.5:1 on its surface.
- Focus is always visible: 2px Google-blue outline with 2px offset.

## 7. Anti-slop

- No decorative arrows except real direction/date separators (`→`).
- No interpunct decoration; `·` separates real fields only.
- No uppercase eyebrows restating the page title; `.section-label` is normal
  case and names the area/group.
- No cream/beige paper bands; the canvas is warm off-white `#FAF9F9`.
- No italic emphasis, sparkle/wand icons, numbered section markers, pulsing
  dots, scroll reveal animations or invented numbers.
- No stacked card grids meant to look designed; cards hold real records, forms
  or tools.
- No words like "quiet", "real" or "effortless" in UI copy.
