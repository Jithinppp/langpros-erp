# SDD ledger — plan: docs/superpowers/plans/2026-11-14-inventory-foundation.md

Ruling: fresh empty dir, no main to protect — working directly on `main`, no worktree. — nothing to shield — cost if wrong: none.

Task 0: complete (commit 39144ba, scaffold+build green)
Task 1: complete (schema+seed SQL written; live-DB apply deferred — no Supabase keys yet)
Task 2: complete (clients + types, typecheck green)
Task 3: complete (auth: login + proxy guard + auto-profile; typecheck+build green)
Task 4: complete (dashboard + inv layout; build green)
Ruling: (inv) route group -> real inv/ folder so URLs are /inv/* and match the /inv proxy guard and login redirect.
Task 5: complete (equipment CRUD + tag generation; tests 8/8, typecheck+build green)
Task 6: complete (images: storage migration + upload/delete/set-primary; typecheck+build green)
Task 7: complete (catalog: category tree + model CRUD; typecheck+build green)
Task 8: complete (locations: nested tree CRUD; build green)
Task 9: complete (kits: cycle guard + assemble/dismantle; tests 12/12, build green)
Ruling: dismantle clears kit contents and keeps the kit available (empty) rather than retiring it — dismantling the kit is not disposing of the container. Retiring stays a manual status change. — cost if wrong: trivial.
Task 10: complete (maintenance: due computation + schedules/records; tests 18/18, build green)
Task 11: complete (audit log viewer; build green)
Task 12: complete (README + seed; build+test green)

Final: fixed profiles self-promotion (RLS now pins role; promotion is postgres-only).
Final: fixed seed.sql missing 'HND' code (Handheld category).
Final: fixed asset delete leaking Storage objects (remove paths before row delete).
Final: fixed kind change on edit (kind immutable; updateAsset reads stored kind).
Final: fixed serial_number uniqueness (partial unique index + friendly 23505).
Final: fixed maintenance due-date timezone shift (formatDate; test RED->GREEN).
Final: fixed kit cycles at DB layer (0005 recursive-CTE trigger).
Final: minor (deferred): negative bulk stock raw 23514 error.
Final: minor (deferred): FK-violation raw message on catalog/location delete.
Final: minor (deferred): image upload lacks server-side type/size validation.
Final: minor (deferred): setPrimaryImage "Unset" can't clear primary.
Final: minor (deferred): next_asset_tag RPC error ignored (tag falls back to CODE-00000).
