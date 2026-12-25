# LangPros ERP mobile

Expo React Native companion app for all LangPros roles: TECH, INV, PM,
PM-INV and the planned ADMIN role.

## Run

1. Copy `.env.example` to `.env.local` and fill the Supabase URL + anon key
   (same values as the web app's `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
2. `npm install`
3. `npm start` then open in Expo Go / an iOS simulator / Android emulator.

Typecheck: `npm run typecheck`.

## Scope (MVP)

- Email/password sign-in against the existing Supabase accounts and RLS.
- Role-aware dashboard and navigation for TECH, INV, PM, PM-INV.
- Projects list + project detail with gear lines and out/back state.
- Camera QR/Code 128 scanning + manual code entry:
  - Project context: checks gear in if open, otherwise checks out a planned
    asset; flight-case codes check the whole case in/out.
  - Global lookup: resolves asset / case / unit codes and opens the item.
- Read-only Assets, Kits, Numbered units, Flight cases, Profile/sign out.

Full INV/PM editing, offline queue and ADMIN user management are planned in
`docs/TECH_MOBILE_BLUEPRINT.md`.
