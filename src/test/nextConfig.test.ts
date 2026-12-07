// @vitest-environment node
import nextConfig, { MEDIA_CSP, securityHeaders } from "../../next.config";

describe("next.config security headers", () => {
  it("applies them to every path, and a sandbox CSP to stored media", async () => {
    await expect(nextConfig.headers?.()).resolves.toEqual([
      { source: "/:path*", headers: securityHeaders },
      { source: "/media/:path*", headers: [{ key: "Content-Security-Policy", value: MEDIA_CSP }] },
    ]);
    expect(MEDIA_CSP).toContain("default-src 'none'");
    expect(MEDIA_CSP).toContain("sandbox");
    expect(MEDIA_CSP).toContain("frame-ancestors 'none'");
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it.each([
    ["Content-Security-Policy", "frame-ancestors 'none'"],
    ["X-Frame-Options", "DENY"],
    ["X-Content-Type-Options", "nosniff"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ])("sets %s: %s", (key, value) => {
    expect(securityHeaders).toContainEqual({ key, value });
  });

  it("lets Server Actions take media uploads, under Vercel's 4.5 MB request cap", () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe("4mb");
  });

  it("sets HSTS for two years and a restrictive Permissions-Policy", () => {
    const get = (key: string) => securityHeaders.find((header) => header.key === key)?.value;
    expect(get("Strict-Transport-Security")).toContain("max-age=63072000");
    expect(get("Permissions-Policy")).toContain("microphone=()");
  });
});
