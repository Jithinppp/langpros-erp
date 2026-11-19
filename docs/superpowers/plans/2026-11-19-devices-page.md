# Devices page — implementation plan

Date: 2026-11-19
Design: docs/superpowers/specs/2026-11-19-devices-page-design.md

## Tasks

1. **Migration `0006_devices.sql`** — `models.code`, `models.last_device_number`,
   unique index on `(category_id, upper(code))`, `devices` table + RLS (INV),
   `next_device_numbers(model_id, count)` RPC. Test: run against a local DB or
   review SQL; no app test for migrations here.
2. **Types** — `Model.code`, `Model.last_device_number`, `Device`, `devices`
   table entry, `next_device_numbers` function signature.
3. **`lib/devices.ts`** + tests — `deviceCodePrefix(categoryCode, modelCode)`
   returns `REC-LBB08` or null; length guard ≤ 20 chars. Test first.
4. **Catalog model form** — code input in `ModelFields` (shared by create and
   edit), accepted by `createModel` / `updateModel`, uppercased, validated
   (`[A-Z0-9]{1,10}`), friendly duplicate message.
5. **Nav** — "Devices" item under Kits.
6. **`/inv/devices`** — list: code, model (make + name), serial, location,
   status; search by code/serial; filter by category; 50 per page.
7. **`/inv/devices/new`** — model (grouped select), quantity, location, notes;
   `createDevices` allocates numbers in one RPC and inserts in chunks of 500.
8. **`/inv/devices/[id]`** — edit serial/location/status/notes; retire; label link.
9. **`/inv/devices/[id]/label`** — reuse the sticker; extract `qrSvg` /
   `barcodeSvg` from the asset label page into `lib/labels.ts`.

Verification: `npx next build`, `npx eslint .`, `npm test`.
Not in this slice: label sheet for a range, CSV import for devices, audit log.

## Review focus

- Batch add creates exactly `quantity` rows with consecutive codes and correct
  padding; a failed insert does not leave codes unassigned silently.
- A model without a code (or a category without one) is refused with a readable
  message, not `REC--00001`.
- Codes never regenerate on edit; no delete path.
- Device pages are INV-only through RLS, and no device row leaks into the
  assets list or asset counts.
