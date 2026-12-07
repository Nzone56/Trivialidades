export const ADMIN_HOME_PATH = "/admin";
export const ADMIN_SIGN_IN_PATH = "/admin/ingresar";

/** Panel routes: `/admin` and everything under it. */
export function isAdminPath(pathname: string): boolean {
  return pathname === ADMIN_HOME_PATH || pathname.startsWith(`${ADMIN_HOME_PATH}/`);
}

/** Pages a signed-out visitor may open inside the panel. */
export function isPublicAdminPath(pathname: string): boolean {
  return pathname === ADMIN_SIGN_IN_PATH;
}
