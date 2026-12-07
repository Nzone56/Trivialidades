type DevSignInEnv = Partial<Record<"NODE_ENV" | "DATABASE_URL" | "ADMIN_EMAIL" | "ADMIN_PASSWORD", string | undefined>>;

/**
 * The one-click dev sign-in exists only in `next dev` against a local `file:` database, with the seeded admin's
 * credentials in `.env.local`. Never in a production build, never against Turso.
 */
export function isDevSignInEnabled(env: DevSignInEnv): boolean {
  return env.NODE_ENV === "development" && Boolean(env.DATABASE_URL?.startsWith("file:")) && Boolean(env.ADMIN_EMAIL) && Boolean(env.ADMIN_PASSWORD);
}
