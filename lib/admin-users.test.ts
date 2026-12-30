import { describe, expect, it } from "vitest";
import { authUserStatus, isAuthUserDisabled } from "./admin-users";

describe("admin user status", () => {
  it("marks future bans as disabled", () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    expect(authUserStatus({ banned_until: future })).toBe("disabled");
    expect(isAuthUserDisabled({ banned_until: future })).toBe(true);
  });

  it("marks past bans as active once confirmed", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    expect(
      authUserStatus({ banned_until: past, email_confirmed_at: "2026-01-01T00:00:00Z" }),
    ).toBe("active");
    expect(isAuthUserDisabled({ banned_until: past })).toBe(false);
  });

  it("marks unconfirmed accounts as invited", () => {
    expect(authUserStatus({})).toBe("invited");
  });
});
