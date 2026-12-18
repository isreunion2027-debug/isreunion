import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHeader, PROVIDER_LABEL, StatCard, fmtDate } from "@/components/admin/ui";
import { formatTaka } from "@/lib/utils";
import { getDashboardStats } from "@/modules/admin/admin-payment.service";
import { can, ROLE_LABELS } from "@/modules/authentication/permissions";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const admin = await requirePagePermission("dashboard.view");
  const s = await getDashboardStats();
  const money = can(admin.role, "payments.view");

  return (
    <div className="max-w-5xl">
      <PageHeader eyebrow="Dashboard" title={`স্বাগতম, ${admin.name}`}>
        <span className="text-sm text-muted">{ROLE_LABELS[admin.role]}</span>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Registrations" value={String(s.totalRegistrations)} hint={`${s.awaiting} pending · ${s.closed} closed`} href="/admin/registrations" />
        <StatCard label="Confirmed" value={String(s.confirmed)} hint={`${s.confirmedPeople} জন (অতিথিসহ)`} href="/admin/registrations?status=CONFIRMED" />
        {money ? (
          <>
            <StatCard
              label="Waiting verification"
              value={String(s.pendingPayments)}
              hint={formatTaka(s.pendingAmount)}
              href="/admin/payments?status=PENDING"
            />
            <StatCard label="Collected (net)" value={formatTaka(s.collected)} hint={s.refunded ? `Refunded ${formatTaka(s.refunded)}` : "Verified payments"} />
          </>
        ) : null}
      </div>

      {money ? (
        <Card title="সবচেয়ে পুরোনো অপেক্ষমাণ পেমেন্ট" className="mt-6">
          {s.oldestPending.length === 0 ? (
            <Empty>যাচাইয়ের অপেক্ষায় কোনো পেমেন্ট নেই। ✓</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {s.oldestPending.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <span className="font-mono font-bold text-navy">{p.registration.registrationCode}</span> · {p.registration.name}
                    <div className="text-xs text-muted">
                      {PROVIDER_LABEL[p.provider]} · {formatTaka(p.amount)} · {fmtDate(p.createdAt)}
                    </div>
                  </div>
                  <Link href={`/admin/payments/${p.id}`} className="rounded-lg bg-navy px-3 py-1.5 text-xs font-bold text-white">
                    Review →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
