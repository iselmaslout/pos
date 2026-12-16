import type { NextConfig } from "next";

const previewHost = process.env.CODEX_PREVIEW_HOST;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1", ...(previewHost ? [previewHost] : [])],
};

export default nextConfig;

