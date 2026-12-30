import type { NextConfig } from "next";
import { securityHeaders } from "./config/security-headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Pictures are shrunk to 3 MB at most before they are uploaded.
    serverActions: { bodySizeLimit: "4mb" },
  },
  async headers() {
    const headers = securityHeaders({
      appUrl: process.env.NEXT_PUBLIC_APP_URL,
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      dev: process.env.NODE_ENV === "development",
    });
    return [{ source: "/:path*", headers }];
  },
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
