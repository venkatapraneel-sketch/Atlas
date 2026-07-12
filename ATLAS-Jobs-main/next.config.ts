import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  webpack(config) {
    config.resolve.alias['convex/react'] = path.resolve(__dirname, 'src/lib/convex-supabase-mock.tsx');
    config.resolve.alias['convex/react-clerk'] = path.resolve(__dirname, 'src/lib/convex-supabase-mock.tsx');
    return config;
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: process.env.NODE_ENV === "development"
          ? "http://127.0.0.1:8000/api/:path*"
          : `${process.env.BACKEND_API_URL || "http://127.0.0.1:8000"}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
