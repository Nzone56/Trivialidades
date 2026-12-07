import type { ReactNode } from "react";

import { requireAdmin } from "../server/auth";

/** Renders its children only for the admin; anyone else is redirected to the sign-in page. */
export async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}
