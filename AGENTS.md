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
