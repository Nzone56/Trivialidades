import type { Metadata } from "next";

import { SignInPage } from "@/features/admin/components/SignInPage";
import { ADMIN_COPY } from "@/features/admin/copy";

export const metadata: Metadata = {
  title: ADMIN_COPY.signIn.metaTitle,
};

export default function AdminSignInRoute() {
  return <SignInPage />;
}
