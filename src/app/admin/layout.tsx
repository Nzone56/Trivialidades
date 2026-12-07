import type { Metadata } from "next";

// The whole panel stays out of search engines (CLAUDE.md §7). proxy.ts also sends X-Robots-Tag: noindex.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
