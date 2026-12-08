/** The player sign-in page (identity step). Google errors reach it through `PLAYER_CONTINUE_PATH`. */
export const PLAYER_SIGN_IN_PATH = "/ingresar";
/** Same-site hop after Google's callback, so the Strict session cookie is sent (see `ContinueRedirect`). */
export const PLAYER_CONTINUE_PATH = "/ingresar/continuar";
/** Query parameter with the path to return to. */
export const RETURN_PARAM = "destino";
export const DEFAULT_RETURN_PATH = "/";

/**
 * A same-origin path to return to, or `/`. Refuses absolute and protocol-relative URLs ("//evil.com", "/\\evil.com"),
 * so a crafted link can't bounce a player to another site, and never returns into the admin panel.
 */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.length > 512) return DEFAULT_RETURN_PATH;
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\s]/.test(value)) return DEFAULT_RETURN_PATH;
  let url: URL;
  try {
    url = new URL(value, "http://local.invalid");
  } catch {
    return DEFAULT_RETURN_PATH;
  }
  if (url.origin !== "http://local.invalid") return DEFAULT_RETURN_PATH;
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/") || url.pathname.startsWith("/api/")) return DEFAULT_RETURN_PATH;
  return `${url.pathname}${url.search}`;
}

/** `/ingresar?destino=…` (or `/ingresar/continuar?destino=…`) for a return path. */
export function withReturnPath(base: string, returnTo: string): string {
  const path = safeReturnPath(returnTo);
  return path === DEFAULT_RETURN_PATH ? base : `${base}?${new URLSearchParams({ [RETURN_PARAM]: path })}`;
}

/** Query parameter Better Auth adds to the error callback (`error=account_already_linked_to_different_user`, …). */
export const ERROR_PARAM = "error";
const ERROR_CODE = /^[a-z0-9_]{1,64}$/i;

/**
 * Where `/ingresar/continuar` sends the player. Google's success and error callbacks both land there, so the next page
 * gets the Strict session cookie either way: on success the return path, on an error the sign-in page with the code.
 */
export function continueDestination(returnTo: unknown, error: unknown): string {
  if (typeof error !== "string" || !ERROR_CODE.test(error)) return safeReturnPath(returnTo);
  const signIn = withReturnPath(PLAYER_SIGN_IN_PATH, safeReturnPath(returnTo));
  return `${signIn}${signIn.includes("?") ? "&" : "?"}${new URLSearchParams({ [ERROR_PARAM]: error })}`;
}
