"use client";

import { useState } from "react";
import { NavLinks } from "@/components/layout/nav-links";
import { ButtonLink } from "@/components/ui/button-link";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        className="grid size-10 place-items-center rounded-lg border border-line text-navy"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open ? (
        <div id="mobile-nav" className="absolute inset-x-0 top-[76px] border-b border-line bg-white px-[4%] pb-5 pt-2 shadow-lg">
          <NavLinks vertical onNavigate={close} />
          <ButtonLink href="/register" onClick={close} className="mt-3 w-full">
            Join the Reunion ↗
          </ButtonLink>
        </div>
      ) : null}
    </div>
  );
}
