import type { NextConfig } from "next";

// cacheComponents is intentionally off: every ExamSlot page is per-user and
// cookie-authenticated, so classic dynamic rendering is simpler and safer.
const nextConfig: NextConfig = {
  experimental: {
    // Student photos are capped at 1 MB in the action; leave room for multipart overhead.
    serverActions: { bodySizeLimit: "2mb" },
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
