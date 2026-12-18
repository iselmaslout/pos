import type { NextConfig } from "next";

const previewHost = process.env.CODEX_PREVIEW_HOST;
const isProduction = process.env.NODE_ENV === "production";
const erpnextUrl = process.env.ERPNEXT_URL ?? "http://localhost:8084";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep `next build` from replacing the JavaScript chunks used by the live
  // development preview. Both commands may run at the same time in Cloud.
  distDir: isProduction ? ".next-build" : ".next",
  allowedDevOrigins: ["127.0.0.1", ...(previewHost ? [previewHost] : [])],
  async rewrites() {
    return [
      {
        source: "/erpnext/:path*",
        destination: `${erpnextUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;

