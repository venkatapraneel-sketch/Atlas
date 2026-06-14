import type { NextConfig } from "next";

import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(process.cwd()),
    resolveAlias: {
      "@clerk/nextjs": "./src/mocks/clerk.tsx",
      "convex/react": "./src/mocks/convex.tsx",
    },
  },
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@clerk/nextjs": path.resolve(process.cwd(), "src/mocks/clerk.tsx"),
      "convex/react": path.resolve(process.cwd(), "src/mocks/convex.tsx"),
    };
    return config;
  },
};

export default nextConfig;
