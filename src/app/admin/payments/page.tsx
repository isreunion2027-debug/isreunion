import type { Metadata } from "next";
import Link from "next/link";
import { Empty, FilterTabs, PageHeader, Pagination, PROVIDER_LABEL, SearchBox, StatusBadge, TableWrap, fmtDate } from "@/components/admin/ui";
import { formatTaka } from "@/lib/utils";
import { listPayments } from "@/modules/admin/admin-payment.service";
import { PAYMENT_FILTERS, pageSchema, searchSchema, type PaymentFilter } from "@/modules/admin/admin.validation";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Payments" };

export default async function AdminPaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  await requirePagePermission("payments.view");
  const sp = await searchParams;
  const status: PaymentFilter = (PAYMENT_FILTERS as readonly string[]).includes(String(sp.status))
    ? (sp.status as PaymentFilter)
    : "PENDING";
  const q = searchSchema.parse(typeof sp.q === "string" ? sp.q : "");
  const page = pageSchema.parse(sp.page);
  const { rows, total, pages } = await listPayments({ filter: status, q, page });

  return (
    <div className="max-w-6xl">
      <PageHeader eyebrow="Payments" title="পেমেন্ট যাচাই">
        <span className="text-sm text-muted">{total} টি</span>
      </PageHeader>
      <FilterTabs base="/admin/payments" current={status} options={PAYMENT_FILTERS} q={q} />
      <SearchBox base="/admin/payments" status={status} q={q} placeholder="Code, TrxID, phone বা নাম" />

      {rows.length === 0 ? (
        <Empty>{status === "PENDING" && !q ? "যাচাইয়ের অপেক্ষায় কোনো পেমেন্ট নেই। ✓" : "কিছু পাওয়া যায়নি।"}</Empty>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th>Submitted</th>
              <th>Registration</th>
              <th>Method</th>
              <th>TrxID / Sender</th>
              <th>Amount</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="whitespace-nowrap text-xs text-muted">{fmtDate(p.createdAt)}</td>
                <td>
                  <div className="font-mono font-bold text-navy">{p.registration.registrationCode}</div>
                  <div className="text-xs text-muted">
                    {p.registration.name} · {p.registration.batch}
                  </div>
                </td>
                <td>{PROVIDER_LABEL[p.provider]}</td>
                <td>
                  <div className="font-mono">{p.transactionId}</div>
                  <div className="text-xs text-muted">{p.senderNumber ?? "—"}</div>
                </td>
                <td className={p.amount !== p.registration.totalAmount ? "font-bold text-red-600" : undefined}>{formatTaka(p.amount)}</td>
                <td>
                  <StatusBadge status={p.status} />
                </td>
                <td>
                  <Link href={`/admin/payments/${p.id}`} className="font-bold text-navy hover:underline">
                    {p.status === "PENDING" ? "Review →" : "Open →"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination base="/admin/payments" page={page} pages={pages} params={{ status, ...(q ? { q } : {}) }} />
    </div>
  );
}
