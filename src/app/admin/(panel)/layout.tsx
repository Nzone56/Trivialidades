import { Suspense } from "react";

import { AdminGate } from "@/features/admin/components/AdminGate";
import { PanelSkeleton } from "@/features/admin/components/PanelSkeleton";
import { Toaster } from "@/shared/components/ui/sonner";

// Every panel page renders only after the server confirms an admin session (CLAUDE.md §3).
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <Suspense fallback={<PanelSkeleton />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
      <Toaster position="top-center" richColors closeButton />
    </>
  );
}
