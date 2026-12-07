import type { Metadata } from "next";

import { PanelHome } from "@/features/admin/components/PanelHome";
import { ADMIN_COPY } from "@/features/admin/copy";
import { requireAdmin } from "@/features/admin/server/auth";

export const metadata: Metadata = {
  title: ADMIN_COPY.panel.metaTitle,
};

export default async function AdminHomeRoute() {
  const admin = await requireAdmin();
  return <PanelHome admin={admin} />;
}
