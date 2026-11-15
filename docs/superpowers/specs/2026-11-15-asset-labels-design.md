# Asset Labels (QR + Code 128 Barcode) — Design Spec

**Date:** 2026-11-15
**Status:** Approved
**Size:** Small change

## Intent & Why

Every physical piece of serialized gear and every kit needs a printed sticker (`AUD-00012`, `KIT-00007`) so technicians and warehouse staff can scan items with either a handheld scanner gun or a phone camera to look up gear and (in the next phase) check items out and in against a project's gear list.

## Goals

- Render a printable sticker on every `serialized` and `kit` asset detail page (`/inv/assets/[id]`).
- Let the user switch the sticker between **QR code** (for small gear / phone cameras / 2D guns) and **Code 128 barcode** (for flat surfaces / 1D laser guns).
- Encode the plain `asset_tag` (`AUD-00012`) in both codes so USB/Bluetooth scanner guns and the future React Native app read the exact same identifier.
- Print a single sticker cleanly to a dedicated label printer (`window.print()` with `@media print` isolating the sticker and sizing the page to the label).
- Jump straight to `/inv/assets/[id]` when a scanner gun types an exact `asset_tag` + Enter into the top search bar (`/inv/assets?q=AUD-00012`).

## Non-goals (this step)

- Bulk assets (`kind = 'bulk'`) do not get stickers because they have no `asset_tag`.
- Project assignment (`project_items`) and the technician project check-out / check-in scanner are Steps 2 & 3, built next.

## Anti-goals

- Do not encode a hardcoded domain URL in the QR/barcode — encoding `asset_tag` alone keeps stickers valid across environments, white-label deployments, offline mobile scanning, and USB keyboard-wedge scanner guns.
- Do not add heavy native/canvas dependencies for barcode rendering.

## Constraints

- Next.js App Router + TypeScript + Tailwind v4.
- White-label organisation name comes from `NEXT_PUBLIC_ORG_NAME` (`orgName`).
- Must render crisp vector `<svg>` output so thermal/laser label printers print sharp edges at any DPI.

## Approaches Considered

1. **QR-only:** Compact and durable, but unreadable by 1D-only laser scanner guns.
2. **Code-128 Barcode-only:** Works with every laser gun and camera, but too wide (~45 mm) for small mics/packs.
3. **Switchable QR + Code-128 Barcode (Chosen):** Toggle between QR and Code-128 SVG on the label card before printing. Covers tiny gear, flight cases, phone cameras, and all handheld guns.

## Design

### 1. Sticker content & layout
```
QR mode (compact, default)              Barcode mode (wide)
┌─────────────────────────────┐         ┌─────────────────────────────┐
│ ┌────────┐  LangPros        │         │ LangPros · Shure ULXD2 #1   │
│ │ ██▄▄██ │  AUD-00012       │         │ ▐▌▐▐▌▌▐▌▐▐▌▐▌▐▌▐▐▌▌▐▌▐▐▌▌   │
│ │ ▀▀██▀▀ │  Shure ULXD2 #1  │         │         AUD-00012           │
│ └────────┘  SN: 849201      │         └─────────────────────────────┘
└─────────────────────────────┘
```
- Shows: `orgName`, `asset_tag` (bold monospace), asset `name` (or model name fallback), and `serial_number` when present.

### 2. Encoders (pure SVG, unit-tested)
- **Code 128B (`lib/barcode.ts`):** Pure TypeScript encoder (~45 lines, zero dependencies) turning an ASCII `asset_tag` into bar widths + checksum + stop pattern, rendered as `<svg>`.
- **QR Code (`qrcode` small SVG generator or pure TS matrix):** Renders the `asset_tag` as a crisp `<svg>` path with error-correction level `M`.

### 3. UI & Printing (`components/asset-label.tsx`)
- Placed on `/inv/assets/[id]` for `serialized` and `kit` assets.
- Controls: `QR` / `Barcode` pill toggle + **Print label** button.
- Dedicated print route `/inv/assets/[id]/label?format=qr|barcode` (or print stylesheet isolation) that renders **only** the sticker with `@page { margin: 0 }` and auto-opens the system print dialog for the label printer.

### 4. Scanner-gun quick jump (`/inv/assets/page.tsx`)
- When `/inv/assets?q=<input>` matches a single asset's `asset_tag` case-insensitively (e.g. a scanner gun types `AUD-00012` + Enter into the top bar), redirect straight to `/inv/assets/[id]`.
