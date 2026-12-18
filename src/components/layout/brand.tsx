import Link from "next/link";
import { cn } from "@/lib/utils";

export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3 font-extrabold tracking-wide" aria-label="Homecoming — home">
      <span className="grid size-10 place-items-center rounded-xl bg-navy text-lg text-gold" aria-hidden>
        R
      </span>
      <span className={cn(dark ? "text-white" : "text-navy")}>
        HOME<span className={dark ? "text-gold" : "text-gold-dark"}>COMING</span>
        <span className={cn("block text-[9px] font-bold tracking-[2px]", dark ? "text-[#9eacc0]" : "text-[#8994a5]")}>
          REUNION 2026
        </span>
      </span>
    </Link>
  );
}
