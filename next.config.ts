// [CONFIG]
// What: Next.js settings: Cache Components and partial prefetching (fast page loads), Tailwind for
//       Turbopack.
// Why:  How the framework builds and serves the app.

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
