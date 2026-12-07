import type { NextConfig } from "next";

// Tailwind runs through PostCSS (postcss.config.mjs). The scaffold's `@tailwindcss/turbopack` loader rule was removed:
// in a previous project its output was not invalidated on edits, so `next dev` kept serving stale CSS.
const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // `next dev` only: lets a phone open the dev server by the computer's LAN IP. No effect on production builds.
  allowedDevOrigins: ["192.168.*.*"],
  // Don't advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
};

export default nextConfig;
