import { describe, expect, it } from "vitest";

import { friendlyDbError } from "./errors";

const withMessage = (message: string) => ({ message });

describe("friendlyDbError", () => {
  it("maps a missing column (unapplied migration) to a migration hint", () => {
    const pg = withMessage('column "supplier_id" of relation "project_items" does not exist');
    const postgrest = withMessage(
      "Could not find the 'supplier_id' column of 'project_items' in the schema cache",
    );
    expect(friendlyDbError(pg)).toMatch(/migration/i);
    expect(friendlyDbError(postgrest)).toMatch(/migration/i);
  });

  it("maps a row-level-security rejection to a policy message", () => {
    const error = withMessage(
      'new row violates row-level security policy for table "project_items"',
    );
    expect(friendlyDbError(error)).toMatch(/row-level security/i);
  });

  it("maps duplicates, and stays quiet on anything else", () => {
    expect(friendlyDbError(withMessage("duplicate key value violates unique constraint"))).toMatch(
      /exists/i,
    );
    expect(friendlyDbError(withMessage("connection refused"))).toBeNull();
    expect(friendlyDbError(null)).toBeNull();
  });
});
