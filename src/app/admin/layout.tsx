import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin" },
  robots: { index: false, follow: false },
};

/**
 * Admin area. Everything here depends on the signed-in admin, so it renders at request time
 * behind a Suspense boundary. Access control happens in AdminShell (session) and in each
 * page / action (permission) through src/server/dal/auth.dal.ts.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-screen bg-cream">
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-sm text-muted" role="status">
            Loading admin panel…
          </div>
        }
      >
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </div>
  );
}
