import { PLAYERS_COPY } from "../copy";

/** Better Auth's error when the Google account already belongs to another user. */
const ACCOUNT_TAKEN = "account_already_linked_to_different_user";

/** The message for the `error` Better Auth appends to the identity page after a failed Google sign-in or link; null without one. */
export function identityErrorMessage(code: unknown): string | null {
  if (typeof code !== "string" || code === "") return null;
  return code.toLowerCase() === ACCOUNT_TAKEN ? PLAYERS_COPY.identity.linkTaken : PLAYERS_COPY.identity.googleError;
}
