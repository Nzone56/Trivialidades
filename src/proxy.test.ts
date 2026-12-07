// @vitest-environment node
import { NextRequest } from "next/server";

import { config, proxy } from "./proxy";

const request = (path: string, init: { method?: string; cookie?: string } = {}) =>
  new NextRequest(new URL(path, "http://localhost:3000"), {
    method: init.method ?? "GET",
    headers: init.cookie ? { cookie: init.cookie } : {},
  });

function expectPanelHeaders(response: Response) {
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
}

describe("proxy", () => {
  it("runs only on panel routes", () => {
    expect(config.matcher).toEqual(["/admin", "/admin/:path*"]);
  });

  it("lets a signed-out visitor open the sign-in page", () => {
    const response = proxy(request("/admin/ingresar"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expectPanelHeaders(response);
  });

  it.each(["/admin", "/admin/trivias/1"])("redirects a signed-out page visit to %s to sign-in", (path) => {
    const response = proxy(request(path));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/admin/ingresar");
    expectPanelHeaders(response);
  });

  it("answers 401 to any other signed-out request", () => {
    const response = proxy(request("/admin", { method: "POST" }));
    expect(response.status).toBe(401);
    expectPanelHeaders(response);
  });

  it.each(["better-auth.session_token=abc", "__Secure-better-auth.session_token=abc"])("passes a request with a session cookie (%s) on to the server check", (cookie) => {
    const response = proxy(request("/admin", { cookie }));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expectPanelHeaders(response);
  });
});
