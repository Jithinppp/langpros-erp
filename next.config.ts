import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents/partialPrefetching disabled: app is per-user dynamic data (Supabase),
  // and the Cache Components model requires Suspense-wrapping every uncached read.
  // Zero router-cache for dynamic routes: in an inventory app a stale page is
  // a lie (double bookings, phantom projects), so every navigation re-queries.
  experimental: {
    staleTimes: {
      dynamic: 0,
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
