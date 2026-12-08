import { getAuth } from "@/shared/lib/auth/auth";

/**
 * Google's OAuth callback, the only Better Auth HTTP endpoint the app serves: every other auth step runs through
 * Server Actions (CLAUDE.md §3). Better Auth checks the state, exchanges the code and sets the session cookie.
 */
export async function GET(request: Request): Promise<Response> {
  return getAuth().handler(request);
}
