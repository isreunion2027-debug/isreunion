import type { Metadata } from "next";
import { Brand } from "@/components/layout/brand";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-screen flex-1 flex-col items-center justify-center bg-gradient-to-br from-navy to-navy-3 px-4 py-10">
      <div className="mb-6 rounded-2xl bg-white px-5 py-3">
        <Brand />
      </div>
      {children}
    </main>
  );
}
