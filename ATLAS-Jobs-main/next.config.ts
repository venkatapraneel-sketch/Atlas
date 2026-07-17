import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:prefix(admin|extension|pipeline|resume|matching|career|company|profiles|applications|supabase)/:path*",
        destination: process.env.NODE_ENV === "development"
          ? "http://127.0.0.1:8000/api/:prefix/:path*"
          : `${process.env.BACKEND_API_URL || "http://127.0.0.1:8000"}/api/:prefix/:path*`,
      },
      {
        source: "/api/:prefix(health|docs|openapi.json)",
        destination: process.env.NODE_ENV === "development"
          ? "http://127.0.0.1:8000/api/:prefix"
          : `${process.env.BACKEND_API_URL || "http://127.0.0.1:8000"}/api/:prefix`,
      },
    ];
  },
};

export default nextConfig;
