import { describe, expect, it } from "vitest";
import { areaFromPath, areaHref } from "./area";

describe("areaFromPath", () => {
  it("reads the area from the URL prefix", () => {
    expect(areaFromPath("/pm-inv/assets")).toBe("pm-inv");
    expect(areaFromPath("/pm/projects/x")).toBe("pm");
    expect(areaFromPath("/inv/assets/x")).toBe("inv");
    expect(areaFromPath("/tech/projects/x")).toBe("tech");
  });
});

describe("areaHref", () => {
  it("leaves INV and PM paths alone", () => {
    expect(areaHref("/inv/assets?low=1", "inv")).toBe("/inv/assets?low=1");
    expect(areaHref("/pm/projects/x", "pm")).toBe("/pm/projects/x");
  });

  it("moves INV and PM paths into /pm-inv", () => {
    expect(areaHref("/inv/assets", "pm-inv")).toBe("/pm-inv/assets");
    expect(areaHref("/inv/assets/x?ok=1", "pm-inv")).toBe(
      "/pm-inv/assets/x?ok=1",
    );
    expect(areaHref("/inv/dashboard", "pm-inv")).toBe("/pm-inv/dashboard");
    expect(areaHref("/pm/dashboard", "pm-inv")).toBe("/pm-inv/dashboard");
    expect(areaHref("/pm", "pm-inv")).toBe("/pm-inv/projects");
    expect(areaHref("/pm?q=acme", "pm-inv")).toBe("/pm-inv/projects?q=acme");
    expect(areaHref("/pm/new", "pm-inv")).toBe("/pm-inv/projects/new");
    expect(areaHref("/pm/projects/x", "pm-inv")).toBe("/pm-inv/projects/x");
    expect(areaHref("/pm/clients", "pm-inv")).toBe("/pm-inv/clients");
  });

  it("keeps tech and already-moved paths", () => {
    expect(areaHref("/tech/projects/x", "pm-inv")).toBe("/tech/projects/x");
    expect(areaHref("/pm-inv/assets", "pm-inv")).toBe("/pm-inv/assets");
  });

  it("moves the shared project page to the manage page", () => {
    expect(areaHref("/projects/x", "pm-inv")).toBe("/pm-inv/projects/x");
  });
});
