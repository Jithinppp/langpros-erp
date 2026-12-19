import type { NextConfig } from "next";

// Photos live in Supabase Storage; Next resizes them instead of shipping originals.
const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return undefined;
  }
})();

const nextConfig: NextConfig = {
  images: {
    remotePatterns: supabaseHost
      ? [
          {
            protocol: "https",
            hostname: supabaseHost,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
  },
  // pdfmake's font paths resolve through __dirname and exceljs is pure Node:
  // keep both as runtime requires instead of bundling them.
  serverExternalPackages: ["pdfmake", "exceljs"],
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
