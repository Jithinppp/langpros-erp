import { describe, it, expect } from "vitest";
import { clientFormSchema, projectFormSchema, lineFormSchema } from "./forms";

describe("clientFormSchema", () => {
  it("requires a name", () => {
    expect(clientFormSchema.safeParse({ name: "" }).success).toBe(false);
    expect(
      clientFormSchema.safeParse({ name: "  " }).error?.issues?.[0]?.message,
    ).toBe("Give the client a name.");
  });

  it("rejects an email without an @", () => {
    expect(
      clientFormSchema.safeParse({ name: "x", email: "nope" }).success,
    ).toBe(false);
  });

  it("accepts a clean client with optional fields empty", () => {
    expect(
      clientFormSchema.safeParse({
        name: "Acme",
        contact: "",
        phones: "",
        email: "",
        website: "",
        notes: "",
      }).success,
    ).toBe(true);
  });
});

describe("projectFormSchema", () => {
  it("rejects a maps link that is not a URL", () => {
    expect(
      projectFormSchema.safeParse({ gmap_url: "maps are nice" }).success,
    ).toBe(false);
  });

  it("accepts empty optional fields", () => {
    expect(
      projectFormSchema.safeParse({
        event_name: "",
        hall_name: "",
        address: "",
        city: "",
        gmap_url: "",
        notes: "",
        color: "",
      }).success,
    ).toBe(true);
  });
});

describe("lineFormSchema", () => {
  it("demands whole quantities of at least one", () => {
    expect(lineFormSchema.safeParse({ quantity: 0, notes: "" }).success).toBe(false);
    expect(lineFormSchema.safeParse({ quantity: 2.5, notes: "" }).success).toBe(false);
    expect(lineFormSchema.safeParse({ quantity: 200, notes: "" }).success).toBe(true);
  });
});
