import type { Metadata } from "next";
import { permissionsFor, ROLE_LABELS } from "@/modules/authentication/permissions";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const admin = await requirePagePermission("dashboard.view");
  const permissions = permissionsFor(admin.role);

  return (
    <div className="max-w-3xl">
      <div className="eyebrow text-gold-dark">Dashboard</div>
      <h1 className="mt-2 text-3xl font-extrabold text-navy">স্বাগতম, {admin.name}</h1>
      <p className="mt-2 text-muted">
        Payment verification, registration list এবং settings পরবর্তী phase-এ এখানে যোগ হবে।
      </p>

      <section className="mt-8 rounded-2xl border border-line bg-white p-6">
        <h2 className="text-lg font-extrabold text-navy">আপনার access</h2>
        <p className="mt-1 text-sm text-muted">
          Role: <strong className="text-navy">{ROLE_LABELS[admin.role]}</strong>
        </p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Permissions">
          {permissions.map((p) => (
            <li key={p} className="rounded-full bg-cream px-3 py-1 font-mono text-xs text-navy">
              {p}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
