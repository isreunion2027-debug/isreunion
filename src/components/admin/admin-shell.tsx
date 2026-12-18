import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { can, ROLE_LABELS, type Permission } from "@/modules/authentication/permissions";
import { logoutAction } from "@/server/actions/auth.actions";
import { getCurrentAdmin } from "@/server/dal/auth.dal";

/** Sidebar items. Each is shown only if the role has the permission (the page checks it again). */
const NAV: Array<{ href: string; label: string; anyOf: Permission[] }> = [
  { href: "/admin", label: "Dashboard", anyOf: ["dashboard.view"] },
  { href: "/admin/payments", label: "Payments", anyOf: ["payments.view"] },
  { href: "/admin/registrations", label: "Registrations", anyOf: ["registrations.view"] },
  { href: "/admin/settings", label: "Event & fee", anyOf: ["settings.event", "settings.fee"] },
  { href: "/admin/payment-methods", label: "Payment methods", anyOf: ["settings.paymentMethods"] },
  { href: "/admin/users", label: "Admins", anyOf: ["users.manage"] },
  { href: "/admin/audit", label: "Audit log", anyOf: ["audit.view"] },
];

export async function AdminShell({ children }: { children: ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin-login");

  const items = admin.twoFactorEnabled ? NAV.filter((i) => i.anyOf.some((p) => can(admin.role, p))) : [];

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="bg-navy text-white md:w-60 md:shrink-0">
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="grid size-9 place-items-center rounded-lg bg-white/10 font-extrabold text-gold" aria-hidden>
            R
          </span>
          <div className="font-extrabold leading-tight">
            HOME<span className="text-gold">COMING</span>
            <div className="text-[9px] tracking-[2px] text-[#9eacc0]">ADMIN PANEL</div>
          </div>
        </div>
        <nav aria-label="Admin" className="px-3 pb-4">
          <ul className="flex gap-1 overflow-x-auto md:flex-col">
            {items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} className="block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold text-[#d7dfeb] hover:bg-white/10 hover:text-white">
                  {i.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/admin/security" className="block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold text-[#d7dfeb] hover:bg-white/10 hover:text-white">
                Security
              </Link>
            </li>
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-line bg-white px-5 py-3">
          <div className="min-w-0 text-sm">
            <div className="truncate font-bold text-navy">{admin.name}</div>
            <div className="text-xs text-muted">
              {ROLE_LABELS[admin.role]} · {admin.twoFactorEnabled ? "2FA on" : "2FA required"}
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="rounded-lg border border-line px-3 py-2 text-sm font-bold text-navy hover:bg-cream">
              Sign out
            </button>
          </form>
        </header>
        <main className="flex-1 p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
