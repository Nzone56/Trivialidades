// @vitest-environment node
import { GET } from "./route";

const handler = vi.fn(async () => new Response(null, { status: 302 }));
vi.mock("@/shared/lib/auth/auth", () => ({ getAuth: () => ({ handler }) }));

describe("GET /api/auth/callback/google", () => {
  it("hands the callback request to Better Auth", async () => {
    const request = new Request("http://localhost:3000/api/auth/callback/google?code=c&state=s");
    const response = await GET(request);
    expect(handler).toHaveBeenCalledWith(request);
    expect(response.status).toBe(302);
  });
});
