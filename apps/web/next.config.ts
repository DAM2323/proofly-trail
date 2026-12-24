import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 90 is only used by the hero photo, which is shown full width.
  images: { qualities: [75, 90] },
  partialPrefetching: true,
  // PGlite loads its WebAssembly and data files from its own package directory at runtime.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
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
