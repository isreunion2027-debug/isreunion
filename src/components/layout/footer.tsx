import Link from "next/link";
import { Brand } from "@/components/layout/brand";

export function Footer() {
  return (
    <footer className="bg-navy-deep py-9 text-white">
      <div className="container-page flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
        <Brand dark />
        <div>
          <div className="font-bold">Made for memories.</div>
          <p className="mt-1 text-xs text-[#9eacc0]">© 2026 Reunion Committee. All rights reserved.</p>
        </div>
        <nav aria-label="Footer" className="flex gap-5 text-xs">
          <Link href="/event" className="text-[#9eacc0] hover:text-gold">
            Event info
          </Link>
          <Link href="/status" className="text-[#9eacc0] hover:text-gold">
            Check status
          </Link>
          <Link href="/register" className="text-gold hover:text-gold-light">
            Register →
          </Link>
        </nav>
      </div>
    </footer>
  );
}
