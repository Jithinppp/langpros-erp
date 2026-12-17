// Which area a request belongs to. Pure so client filters and the proxy can
// use it; the server-side cookie reader lives in lib/area.server.ts.

export type Area = "inv" | "pm" | "pm-inv" | "tech";

export function areaFromPath(path: string): Area {
  if (path.startsWith("/pm-inv")) return "pm-inv";
  if (path.startsWith("/pm")) return "pm";
  if (path.startsWith("/tech")) return "tech";
  return "inv";
}

// Canonical app paths point at /inv or /pm. Under the PM-INV area they move
// to the same section of /pm-inv; every other area keeps the path.
export function areaHref(path: string, area: Area): string {
  if (area !== "pm-inv") return path;

  const cut = path.search(/[?#]/);
  const pathname = cut === -1 ? path : path.slice(0, cut);
  const suffix = cut === -1 ? "" : path.slice(cut);

  const href = (() => {
    if (
      pathname === "/inv" ||
      pathname === "/inv/dashboard" ||
      pathname === "/pm/dashboard"
    ) {
      return "/pm-inv/dashboard";
    }
    if (pathname === "/pm") return "/pm-inv/projects";
    if (pathname === "/pm/new") return "/pm-inv/projects/new";
    if (pathname.startsWith("/pm/projects")) {
      return `/pm-inv/projects${pathname.slice("/pm/projects".length)}`;
    }
    if (pathname.startsWith("/pm/")) {
      return `/pm-inv/${pathname.slice("/pm/".length)}`;
    }
    if (pathname.startsWith("/projects/")) {
      return `/pm-inv/projects/${pathname.slice("/projects/".length)}`;
    }
    if (pathname.startsWith("/inv/")) {
      return `/pm-inv/${pathname.slice("/inv/".length)}`;
    }
    return pathname;
  })();

  return `${href}${suffix}`;
}

// Purchases live under the inventory area; planners read them at /pm.
export function purchasesHref(area: Area, id?: string): string {
  const base =
    area === "pm" ? "/pm/purchases" : areaHref("/inv/purchases", area);
  return id ? `${base}/${id}` : base;
}
