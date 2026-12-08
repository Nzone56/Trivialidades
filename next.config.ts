import type { NextConfig } from "next";

// Security headers on every response (CLAUDE.md §3). The panel adds no-store + noindex in proxy.ts.
// microphone/camera stay off; autoplay is left to the browser default because the player needs audio after a tap.
export const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

export const MEDIA_CSP = "default-src 'none'; frame-ancestors 'none'; sandbox";

// Tailwind runs through PostCSS (postcss.config.mjs). The scaffold's `@tailwindcss/turbopack` loader rule was removed:
// in a previous project its output was not invalidated on edits, so `next dev` kept serving stale CSS.
const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    // Media uploads go through a Server Action (images ≤ 3 MB, audio ≤ 2 MB, plus multipart overhead).
    // Stays under Vercel's 4.5 MB request cap. Next has no per-action limit, so public actions accept 4 MB too (accepted).
    serverActions: { bodySizeLimit: "4mb" },
  },
  cacheComponents: true,
  partialPrefetching: true,
  // `next dev` only: lets a phone open the dev server by the computer's LAN IP. No effect on production builds.
  allowedDevOrigins: ["192.168.*.*"],
  // Don't advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Config headers replace a Route Handler's header of the same name, so the stored files' sandbox CSP lives here
      // (a later rule wins): even a file that slipped past the content check can't run scripts in the app's origin.
      { source: "/media/:path*", headers: [{ key: "Content-Security-Policy", value: MEDIA_CSP }] },
    ];
  },
};

export default nextConfig;
