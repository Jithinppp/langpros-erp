# Tech Scanning & Mobile App Blueprint

## 1. What already exists

The app is ready for scanning more than it looks:

- **Stickers:** asset, numbered-unit and flight-case label pages already print
  either **QR** or **Code 128 barcode** from `lib/labels.ts`.
  - Asset label content = `assets.asset_tag`
  - Unit label content = `numbered_units.code`
  - Case label content = `unit_cases.code`
- **Tech web console:** `/tech/projects/[id]` already has a scan bar backed by
  `techScanAsset` in `app/tech/actions.ts`.
  - Open checkout on this project → checks the asset **in**
  - Otherwise, if the asset is on the project gear list → checks it **out**
  - Only assigned crew can move gear; frozen projects are blocked
- **Existing backend RPCs:** `checkout_asset`, `checkin_asset`,
  `checkout_case`, `checkin_case`, `confirm_count_out`, `confirm_count_in`.
- **Existing gear states:** planned, out, back, subrent, counts.

## 2. Scanning on a PC with a plug-in scanner

**Yes — a USB scanner works without installing anything special.**

Use a **2D scanner** if you print both QR and barcodes. A 1D laser scanner reads
Code 128 only; a 2D imager reads QR + Code 128. USB and Bluetooth scanners
normally operate in **HID keyboard mode**:

1. Plug the scanner into the PC (USB = plug and play).
2. Configure the scanner suffix to **Enter / CR**.
3. Click/focus the scan field on the tech project page.
4. Scan the sticker. The scanner types the tag + Enter; the form submits.

No driver or browser extension is needed. Never rely on scanning into a random
field: the input must be focused.

### Limits of the current PC scan bar

- It does **not auto-focus** or re-focus after a scan reload.
- It scans **asset tags** only; flight cases have a separate case search box.
- Feedback is a page reload + message; no beep or large green/red signal.
- Unit labels exist, but scanning a unit code is not wired into project counts.

### Recommended PC polish (Phase 0)

- Auto-focus and re-focus the scan field after each result (a small client
  scanner component with `autoFocus` + `onBlur` refocus).
- One unified input for **asset tag / case code / unit code**.
- Keep the last result visible in a large pastel banner and play a short
  browser beep (success vs error).
- Optional `/tech/scan` kiosk page: choose a project, then scan continuously
  without page reloads.

## 3. Backend contract for web + mobile

Do not duplicate the check-in/out rules in React Native. Add one shared
Postgres RPC and call it from both the web tech pages and the mobile app.

### `scan_project_code(p_project uuid, p_code text, p_client_scan_id uuid default null)`

Behavior:

1. Require authenticated user assigned to `p_project`; reject completed or
   cancelled projects.
2. Normalize the scanned value: trim, support raw tags and optional URL/prefix
   payloads, match case-insensitively where tags are case-insensitive.
3. Resolve in this order: **asset tag** → **case code** → **unit code**.
4. Decide the one legal move:
   - asset with an open checkout on this project → `checkin_asset`
   - asset on project gear list → `checkout_asset`
   - case with open unit checkouts → `checkin_case`
   - case on project gear list → `checkout_case`
   - unknown / not planned / unavailable → return a readable error
5. Return one JSON result shape:

```json
{
  "action": "checked_out",
  "kind": "asset",
  "code": "REC-01021",
  "label": "REC-01021 · Wireless Receiver",
  "message": "Checked out REC-01021"
}
```

`p_client_scan_id` makes retries idempotent for mobile/offline sync. Store each
scan in an append-only scan log (project, user, code, action, timestamp,
client_scan_id) for history and conflict diagnosis.

Existing labels keep the same content; no sticker reprint is needed.

## 4. Mobile app blueprint (React Native)

### Recommended stack

- **Expo + React Native + TypeScript + Expo Router** — fastest path to iOS and
  Android, camera access and internal builds.
- **Supabase JS client** directly from the app using the same accounts and RLS.
  Do **not** call Next.js Server Actions from mobile; use Supabase Auth + the
  shared scan RPCs.
- **expo-camera** (`CameraView`) for QR + Code 128 camera scanning.
- **expo-secure-store** for the session, **expo-haptics** + audio for scan
  feedback, **expo-sqlite** (or AsyncStorage initially) for the offline cache.
- **expo-notifications** in a later phase for project updates.
- Same Gemini design tokens: warm off-white, sky primary, pastel status pills,
  large touch targets.

Keep the mobile app as a separate `mobile/` Expo project. Share pure TypeScript
types/helpers only where practical; never import Next.js server code into RN.

### Screens

| Screen | Purpose |
| --- | --- |
| Sign in | Existing Supabase email/password account |
| Projects | Assigned active/upcoming jobs, search, today badge |
| Project | Event dates, venue, gear status, big **Scan** CTA, counts |
| Scanner | Full-screen camera, regex-free QR/Code128 detection, torch, manual code entry |
| Scan result | Large pastel result card: checked out / checked in / error |
| Recent scans | Local history for the project + retry state |
| Profile | User, logout, sync status, app version |

### Core scan flow

1. Open an assigned project.
2. Tap **Scan**.
3. Camera reads the printed QR or Code 128.
4. App calls `scan_project_code(projectId, code)`.
5. On success: show green/blue result, short beep + haptic, keep camera open
   for the next item.
6. On error: show red card with reason (`not on gear list`, `already out`,
   `not assigned`, `project frozen`) and allow rescan.

External Bluetooth HID scanners can also type into the manual code field on
phones/tablets.

### Sync and offline plan

**MVP (Phase 2): online-only.** It ships fastest and avoids conflict handling.

**Phase 3: offline queue.**

- Cache assigned projects, project gear lines and open checkouts in SQLite after
  login/sync.
- Allow scans offline; validate against the cached snapshot, show
  `pending sync` on the result.
- Queue scans in order with a UUID `client_scan_id`; replay sequentially when
  online; server dedupes by scan id.
- If the server says the move is no longer valid (for example another tech
  checked it out first), show a conflict card and keep both states visible.
- Refresh cache after each successful sync.

### Security rules

- Enforce assignment, role, project status and availability in Postgres RPCs —
  never trust the app.
- Use only the Supabase anon key in the app; session lives in SecureStore.
- Keep inventory/admin editing out of the mobile app; techs only move gear
  attached to their assigned projects.

## 5. Delivery phases

### Phase 0 — PC scanner readiness (small, web only)

- Focus/refocus scan input, Enter submit, audible + visual result.
- Unify asset/case search in the scan bar.
- Optional dedicated scan page.

**Done when:** a plugged-in scanner can repeatedly scan asset and case stickers
without touching the mouse/keyboard between scans.

### Phase 1 — Shared scan backend

- Add `scan_project_code` RPC + scan log + RLS/assignment checks + tests.
- Make the existing web scan console call the shared RPC.

**Done when:** web and mobile can use one identical API for check-in/out.

### Phase 2 — Expo MVP (internal testing)

- Auth, assigned projects, project detail gear status, camera scanning,
  manual code entry, shared RPC scan, result feedback.
- EAS internal builds for TestFlight / Play internal testing.

**Done when:** a technician can walk a project gear list and check every
stickered item out and back in using only the phone camera.

### Phase 3 — Field hardening

- Offline cache + queued scans + conflict handling.
- Continuous scan mode, Bluetooth scanner support, push notifications.
- Scan history, counts confirmation if needed.

### Phase 4 — Distribution

- App icons/splash, store metadata, EAS production builds, rollout.
- Monitor scan errors and sync conflicts.

## 6. Decisions to confirm before building

1. Do you need **offline scanning** in the first mobile release, or is
   online-only MVP acceptable?
2. Should the first mobile release include **count confirmations** (bulk/model
   quantities), or only stickered asset/case check-in/out?
3. Do you want a dedicated `/tech/scan` PC kiosk page in Phase 0, or just make
   the project page scan bar scanner-friendly?

Recommended start: **Phase 0 + Phase 1 together**, then move to Expo Phase 2
and add offline in Phase 3.
