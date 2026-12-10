import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev badge would show up on stage and in screenshots.
  devIndicators: false,
  // Native image engines load from node_modules at runtime rather than being bundled.
  serverExternalPackages: ["@resvg/resvg-js", "sharp"],
  // Fonts are read from disk at run time by the design and card renderers; on Vercel they must be packed with every route.
  outputFileTracingIncludes: {
    "/**": ["./src/app/fonts/**/*", "./src/server/media/fonts/**/*"],
  },
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
