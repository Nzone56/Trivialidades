import { z } from "zod";

import { ADMIN_COPY } from "../copy";

/** Shared by the sign-in form and the `signIn` Server Action. */
export const signInSchema = z.object({
  email: z.email(ADMIN_COPY.signIn.emailInvalid).max(254),
  password: z.string().min(1, ADMIN_COPY.signIn.passwordRequired).max(256),
});

export type SignInInput = z.infer<typeof signInSchema>;

export type SignInResult = { ok: false; error: string };
