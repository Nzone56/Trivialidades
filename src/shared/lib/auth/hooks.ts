import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "../db/client";
import { user } from "../db/schema";

/** Better Auth's id for email + password accounts. */
const CREDENTIAL_PROVIDER = "credential";

interface AccountRow {
  userId: string;
  providerId: string;
}

/**
 * Before any account row is created: the admin signs in only with the seeded password. Refusing a Google account
 * for an admin user stops Google sign-in (implicit linking by email) or `linkSocial` from opening a second, unthrottled
 * way into the panel. Returning false makes Better Auth fail the sign-in or link.
 */
export async function allowAccountCreate(account: AccountRow): Promise<boolean> {
  if (account.providerId === CREDENTIAL_PROVIDER) return true;
  const [row] = await getDb().select({ role: user.role }).from(user).where(eq(user.id, account.userId));
  return row?.role !== "admin";
}

/** After a social account is linked to a guest, the guest is no longer anonymous: same user id, so their plays stay theirs. */
export async function promoteLinkedGuest(account: AccountRow): Promise<void> {
  if (account.providerId === CREDENTIAL_PROVIDER) return;
  await getDb().update(user).set({ isAnonymous: false }).where(eq(user.id, account.userId));
}
