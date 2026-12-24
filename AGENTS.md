<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Local Testing Rules (user instruction — do not violate)

- NEVER open Chrome (or any browser) yourself to take screenshots or test UI. The user tests visually themselves.
- NEVER run dev servers on ports 3000–3010 (those are the user's). If a server is needed for verification, use a port >=3011 and kill it immediately after.
- NEVER sign up, log in, or create test users using the user's real email or any credentials on their machine. The user tests auth flows themselves.
- If you start a background process (dev server, etc.), kill it before finishing the task. Leave no lingering processes.

## Design Rules (every UI change)

- `DESIGN.md` is the source of truth for tokens, type, spacing and components. Read it before touching UI and update it when you add a pattern.
- Follow `DESIGN.md` §8 (Anti-slop): no decorative arrows, no interpunct decoration, one eyebrow per page, no cream/warm backgrounds, no italic emphasis, no sparkle icons, no pulsing colour dots, no glows or coloured left borders, no made-up stats, no scroll reveal animations.
- One primary action per view; everything else uses `.btn-ghost` / `.btn-small`.
- Reuse the classes in `app/globals.css` (`.card`, `.input`, `.th`, `.td`, `.badge`, `.form-*`) instead of new arbitrary values.
- Every dropdown uses `components/select-menu.tsx` (`SelectMenu`) — never a native `<select>` anywhere in the app. Keep triggers readable (≥~10rem) and let the list fit its longest option (≥ trigger, ≥12rem, cap 24rem) so labels never clip; see `DESIGN.md` §5.
- Never invent copy that claims a capability the app does not have.
- **Action placement:** keep all page-level actions (edit, export, labels,
  delete) together in the detail page header top-right. Never put a lone
  delete button at the bottom or center of a page. Delete actions use the
  circular `.icon-action icon-action-danger` trash button with the shared
  confirm dialog; form actions stay in the form bottom row; table row actions
  sit above the row click target.
- **Hover cards:** any rich hover detail (project/job claims, calendar chips,
  etc.) uses the shared `components/ui/hover-card.tsx` (`HoverCard`,
  `HoverCardTrigger`, `HoverCardContent`): portal white card with
  `--radius-popover`, `shadow-modal`, `p-4` and `z-[60]`. Never hand-roll
  absolute `group-hover` tooltips or use native `title` for rich project
  details. Keep the trigger focusable, and show job id, status, client/event,
  dates, venue/address and PM/crew where available.
- **Numeric inputs:** allow clearing and retyping a number; never clamp or
  snap the value on every keystroke. Keep the raw text while editing, mark
  invalid values with a red field outline (no per-row error paragraph), disable
  submit, and keep server validation as the final check. Applies to every
  quantity/count input, including Add gear rows and bulk selection.
- **Destructive modals:** use the shared `AlertDialog` pattern (`ConfirmAction`
  / `DeleteProject`) with Cancel + red confirm pills and no top-right X close
  button. Form/detail modals may keep `Dialog` + X, but must use `DialogTitle`
  so its reserved right padding keeps the X from overlapping text; never put
  content under the close button.

<!-- ASTRYX:START -->
Astryx v0.7.32 · 180 components
CLI: run every command as `npx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";
  reset.css makes the page follow the OS light/dark setting. Existing app whose own colors don't follow it (no light-dark() or prefers-color-scheme): add :where(html:not([data-theme])) { color-scheme: light } after the imports, plus .dark { color-scheme: dark } if it puts .dark on <html>. A <Theme> doesn't change the app's own colors.

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then Tailwind utilities backed by tokens. No raw hex/px.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any style={{…}}, raw <div>/<span>, imported .css/@apply, or hardcoded/arbitrary value (bg-[#fff], p-[13px]) with the component or a token-backed utility.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
