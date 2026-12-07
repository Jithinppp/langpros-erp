import { headers } from "next/headers";
import { cache } from "react";
import { areaHref, type Area } from "./area";

// The proxy stamps the forwarded request with the area it came from, so a
// page or action does not need the area passed down through every component.
export const areaBase = cache(async (): Promise<Area> => {
  const value = (await headers()).get("x-area");
  return value === "pm-inv" || value === "pm" || value === "tech" ? value : "inv";
});

/** A canonical app path in the area the current action was submitted from. */
export async function areaPath(path: string): Promise<string> {
  return areaHref(path, await areaBase());
}
