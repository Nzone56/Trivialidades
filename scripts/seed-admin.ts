/**
 * Creates or updates the one admin account: `npm run db:seed-admin`.
 * Reads DATABASE_URL, DATABASE_AUTH_TOKEN, ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME (from .env.local or the shell).
 * Run it once per database after `npm run db:migrate`; run it again to reset the password.
 * Set ADMIN_PASSWORD only for the run (not in a committed file), and clear it afterwards.
 */
/* eslint-disable no-console -- a CLI script: the console is its output. */
import { randomUUID } from "node:crypto";

import { createClient } from "@libsql/client";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { z } from "zod";

import { account, user } from "../src/shared/lib/db/schema";

const input = z
  .object({
    DATABASE_URL: z.string().min(1),
    DATABASE_AUTH_TOKEN: z.string().optional(),
    ADMIN_EMAIL: z.email(),
    ADMIN_PASSWORD: z.string().min(12, "ADMIN_PASSWORD needs at least 12 characters"),
    ADMIN_NAME: z.string().min(1).default("Administrador"),
  })
  .parse(process.env);

async function main() {
  const db = drizzle(createClient({ url: input.DATABASE_URL, authToken: input.DATABASE_AUTH_TOKEN || undefined }));
  const email = input.ADMIN_EMAIL.toLowerCase();
  const password = await hashPassword(input.ADMIN_PASSWORD);

  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  const userId = existing?.id ?? randomUUID();

  if (existing) {
    await db.update(user).set({ role: "admin", name: input.ADMIN_NAME, updatedAt: new Date() }).where(eq(user.id, userId));
  } else {
    await db.insert(user).values({ id: userId, email, name: input.ADMIN_NAME, emailVerified: true, role: "admin" });
  }

  const credential = and(eq(account.userId, userId), eq(account.providerId, "credential"));
  const [existingAccount] = await db.select({ id: account.id }).from(account).where(credential);
  if (existingAccount) {
    await db.update(account).set({ password, updatedAt: new Date() }).where(eq(account.id, existingAccount.id));
  } else {
    await db.insert(account).values({ id: randomUUID(), userId, accountId: userId, providerId: "credential", password });
  }

  console.log(`Admin ${existing ? "updated" : "created"}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
