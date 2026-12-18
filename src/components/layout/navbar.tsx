import { Brand } from "@/components/layout/brand";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { NavLinks } from "@/components/layout/nav-links";
import { ButtonLink } from "@/components/ui/button-link";

export function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-[#edf0f4] bg-white/95 backdrop-blur">
      <nav className="container-page relative flex h-[76px] items-center justify-between" aria-label="Main">
        <Brand />
        <div className="hidden md:block">
          <NavLinks />
        </div>
        {/* Wrapper controls visibility: the button's own inline-flex would override `hidden` */}
        <div className="hidden md:block">
          <ButtonLink href="/register">Join the Reunion ↗</ButtonLink>
        </div>
        <MobileMenu />
      </nav>
    </header>
  );
}
