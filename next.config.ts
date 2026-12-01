import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ["pg"],
  cacheComponents: true,
  partialPrefetching: true,
  /** Dev: allow access via hostnames (not only localhost) so HMR/client hydration work. */
  allowedDevOrigins: [
    "dartmoor",
    "127.0.0.1",
    "localhost",
    "reviewer.local",
    "curator.local",
    "reviewer.bamsey.uk",
    "curator.bamsey.uk",
  ],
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
