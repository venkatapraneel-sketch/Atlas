import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const backendUrl = process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8000"
      : (process.env.BACKEND_API_URL || "http://127.0.0.1:8000");

    return [
      {
        source: "/api/supabase/:path*",
        destination: `${backendUrl}/api/supabase/:path*`,
      },
      {
        source: "/api/:path((?!supabase).+)",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
