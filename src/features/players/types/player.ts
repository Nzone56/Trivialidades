/** Who is playing, as the browser may see it. Display data only: authorization always re-reads the session on the server. */
export interface Player {
  id: string;
  name: string;
  /** A Better Auth anonymous user (nickname only). False once Google is linked. */
  isGuest: boolean;
}

export type IdentityResult = { ok: true; name: string } | { ok: false; error: string };
