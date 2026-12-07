import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/shared/lib/auth/auth";

import { ADMIN_SIGN_IN_PATH } from "../lib/paths";

export interface Admin {
  id: string;
  name: string;
  email: string;
}

/**
 * The signed-in admin, or null. Checks the session against the database every time (cookie cache is off),
 * so a revoked session fails at once. Use it in every admin query and Server Action (CLAUDE.md §3).
 */
export async function getAdmin(): Promise<Admin | null> {
  try {
    const result = await getAuth().api.getSession({ headers: await headers() });
    if (!result || result.user.role !== "admin") return null;
    return { id: result.user.id, name: result.user.name, email: result.user.email };
  } catch {
    // Missing env, unreachable database or a malformed cookie: fail closed.
    return null;
  }
}

/** For pages and layouts: the admin, or a redirect to the sign-in page. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect(ADMIN_SIGN_IN_PATH);
  return admin;
}
