import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev badge would show up on stage and in screenshots.
  devIndicators: false,
  // Native image engines load from node_modules at runtime rather than being bundled.
  serverExternalPackages: ["@resvg/resvg-js", "sharp"],
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
