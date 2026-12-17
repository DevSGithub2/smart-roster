// [CONFIG]
// What: Next.js settings: Cache Components and partial prefetching (fast page loads), Tailwind for
//       Turbopack.
// Why:  How the framework builds and serves the app.

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components: Next.js prerenders the static parts of each page and streams the data parts
  // (inside Suspense) on each request.
  /* config options here */
  cacheComponents: true,
  // Prefetch only the static shell of linked pages, so clicking a link feels instant.
  partialPrefetching: true,
  // Let Turbopack (the bundler used for dev and build) run CSS files through Tailwind.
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
