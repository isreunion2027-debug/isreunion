import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, FieldError, SubmitButton } from "@/components/admin/action-form";
import { Card, Facts, PageHeader, PROVIDER_LABEL, StatusBadge, fmtDate, inputClass, labelClass } from "@/components/admin/ui";
import { formatTaka } from "@/lib/utils";
import { findRelatedPayments, getPaymentDetail } from "@/modules/admin/admin-payment.service";
import { can } from "@/modules/authentication/permissions";
import { recordRefundAction, rejectPaymentAction, verifyPaymentAction } from "@/server/actions/admin/payments.actions";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Payment" };

export default async function AdminPaymentDetailPage({ params }: PageProps<"/admin/payments/[id]">) {
  const admin = await requirePagePermission("payments.view");
  const { id } = await params;
  const p = await getPaymentDetail(id);
  if (!p) notFound();

  const reg = p.registration;
  const related = await findRelatedPayments(p.id, p.senderNumber, reg.id);
  const refunded = p.refunds.reduce((n, r) => n + r.amount, 0);
  const amountMismatch = p.amount !== reg.totalAmount;
  const canVerify = can(admin.role, "payments.verify") && p.status === "PENDING" && reg.status === "PENDING";
  const canRefund = can(admin.role, "payments.refund") && p.status === "PAID";

  return (
    <div className="max-w-5xl">
      <p className="mb-3 text-sm">
        <Link href="/admin/payments" className="font-bold text-navy hover:underline">
          ← Payments
        </Link>
      </p>
      <PageHeader eyebrow={`${PROVIDER_LABEL[p.provider]} payment`} title={`TrxID ${p.transactionId}`}>
        <StatusBadge status={p.status} />
      </PageHeader>

      {p.status === "PAID" || p.status === "FAILED" || p.status === "REFUNDED" ? (
        <div
          role="note"
          aria-label="Decision"
          className={
            p.status === "FAILED"
              ? "mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              : "mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          }
        >
          {p.status === "FAILED"
            ? `✖ Rejected${p.verifiedBy ? ` by ${p.verifiedBy.name}` : ""} — ${p.rejectionReason ?? ""}. সদস্য আবার পেমেন্ট জমা দিতে পারবেন।`
            : `✔ Verified${p.verifiedBy ? ` by ${p.verifiedBy.name}` : ""} · ${fmtDate(p.verifiedAt)} · রেজিস্ট্রেশন ${reg.status}`}
          {p.status === "REFUNDED" ? ` · Refunded ${formatTaka(refunded)}` : ""}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-5">
          <Card title="পেমেন্ট">
            <Facts
              rows={[
                ["Method", PROVIDER_LABEL[p.provider]],
                ["Transaction ID", <span key="t" className="font-mono text-base font-bold">{p.transactionId}</span>],
                ["Sender", <span key="s" className="font-mono">{p.senderNumber ?? "—"}</span>],
                [
                  "Amount",
                  <span key="a" className={amountMismatch ? "font-bold text-red-600" : "font-bold"}>
                    {formatTaka(p.amount)}
                    {amountMismatch ? ` (রেজিস্ট্রেশনে ${formatTaka(reg.totalAmount)})` : ""}
                  </span>,
                ],
                ["Submitted", fmtDate(p.createdAt)],
                ["Checked by", p.verifiedBy ? `${p.verifiedBy.name} · ${fmtDate(p.verifiedAt)}` : "—"],
                ["Reject reason", p.rejectionReason],
                ["Refunded", refunded ? formatTaka(refunded) : null],
              ]}
            />
          </Card>

          <Card title="রেজিস্ট্রেশন">
            <div className="flex flex-wrap gap-5">
              {reg.photoPath && can(admin.role, "registrations.view") ? (
                // eslint-disable-next-line @next/next/no-img-element -- private, auth-protected image route
                <img
                  src={`/api/admin/registrations/${reg.id}/photo`}
                  alt={`${reg.name}-এর ছবি`}
                  width={120}
                  height={120}
                  className="size-[120px] rounded-xl border border-line object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <Facts
                  rows={[
                    [
                      "Code",
                      can(admin.role, "registrations.view") ? (
                        <Link key="c" href={`/admin/registrations/${reg.id}`} className="font-mono font-bold text-navy hover:underline">
                          {reg.registrationCode}
                        </Link>
                      ) : (
                        <span key="c" className="font-mono font-bold">{reg.registrationCode}</span>
                      ),
                    ],
                    ["Status", <StatusBadge key="st" status={reg.status} />],
                    ["Name", reg.name],
                    ["Batch / Dept", `${reg.batch} · ${reg.department}`],
                    ["Phone", <span key="ph" className="font-mono">{reg.phone}</span>],
                    ["People", `${reg.guestCount} × ${formatTaka(reg.feePerPerson)} = ${formatTaka(reg.totalAmount)}`],
                  ]}
                />
              </div>
            </div>
          </Card>

          {reg.payments.length > 1 || related.length > 0 ? (
            <Card title="অন্যান্য পেমেন্ট">
              <ul className="grid gap-2 text-sm">
                {reg.payments
                  .filter((x) => x.id !== p.id)
                  .map((x) => (
                    <li key={x.id}>
                      <Link href={`/admin/payments/${x.id}`} className="hover:underline">
                        এই রেজিস্ট্রেশন · {PROVIDER_LABEL[x.provider]} <span className="font-mono">{x.transactionId}</span> ·{" "}
                        {formatTaka(x.amount)} · <StatusBadge status={x.status} />
                      </Link>
                    </li>
                  ))}
                {related.map((x) => (
                  <li key={x.id}>
                    <Link href={`/admin/payments/${x.id}`} className="hover:underline">
                      ⚠ একই sender নম্বর: {x.registration.registrationCode} ({x.registration.name}) · {formatTaka(x.amount)} ·{" "}
                      <StatusBadge status={x.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {p.refunds.length ? (
            <Card title="Refunds">
              <ul className="grid gap-2 text-sm">
                {p.refunds.map((r) => (
                  <li key={r.id}>
                    {formatTaka(r.amount)} · {r.reason}
                    {r.reference ? <> · Ref <span className="font-mono">{r.reference}</span></> : null} · {r.refundedBy.name} ·{" "}
                    {fmtDate(r.createdAt)}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <aside className="grid content-start gap-5">
          {canVerify ? (
            <>
              <Card title="✔ Verify">
                <p className="mb-3 text-xs text-muted">
                  {PROVIDER_LABEL[p.provider]} statement-এ TrxID <strong className="font-mono">{p.transactionId}</strong>, sender ও{" "}
                  {formatTaka(p.amount)} মিলিয়ে দেখুন। Verify করলে রেজিস্ট্রেশন CONFIRMED হবে।
                </p>
                <ActionForm
                  action={verifyPaymentAction}
                  label="Verify payment"
                  confirm={`${formatTaka(p.amount)} পেমেন্ট verify করবেন? (${p.transactionId})`}
                >
                  <input type="hidden" name="paymentId" value={p.id} />
                  <SubmitButton variant="success" className="w-full">
                    Verify payment
                  </SubmitButton>
                </ActionForm>
              </Card>
              <Card title="✖ Reject">
                <ActionForm action={rejectPaymentAction} label="Reject payment" confirm="এই পেমেন্ট reject করবেন?">
                  <input type="hidden" name="paymentId" value={p.id} />
                  <label htmlFor="reject-reason" className={labelClass}>
                    কারণ (সদস্য status পেজে দেখবেন)
                  </label>
                  <textarea id="reject-reason" name="reason" required minLength={5} maxLength={300} rows={3} className={inputClass} />
                  <FieldError name="reason" />
                  <SubmitButton variant="danger" className="mt-3 w-full">
                    Reject payment
                  </SubmitButton>
                </ActionForm>
              </Card>
            </>
          ) : null}

          {canRefund ? (
            <Card title="Refund রেকর্ড">
              <p className="mb-3 text-xs text-muted">
                টাকা আগে {PROVIDER_LABEL[p.provider]}/ব্যাংক থেকে ফেরত পাঠান, তারপর এখানে রেকর্ড করুন। পুরো টাকা ফেরত দিলে রেজিস্ট্রেশন বাতিল হবে।
              </p>
              <ActionForm action={recordRefundAction} label="Record refund" confirm="Refund রেকর্ড করবেন?" resetOnSuccess>
                <input type="hidden" name="paymentId" value={p.id} />
                <div className="grid gap-3">
                  <div>
                    <label htmlFor="refund-amount" className={labelClass}>
                      Amount (৳, সর্বোচ্চ {p.amount - refunded})
                    </label>
                    <input id="refund-amount" name="amount" type="number" min={1} max={p.amount - refunded} defaultValue={p.amount - refunded} required className={inputClass} />
                    <FieldError name="amount" />
                  </div>
                  <div>
                    <label htmlFor="refund-ref" className={labelClass}>
                      Refund TrxID / reference
                    </label>
                    <input id="refund-ref" name="reference" maxLength={64} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="refund-reason" className={labelClass}>
                      কারণ
                    </label>
                    <textarea id="refund-reason" name="reason" required minLength={5} maxLength={300} rows={2} className={inputClass} />
                    <FieldError name="reason" />
                  </div>
                  <SubmitButton variant="ghost">Record refund</SubmitButton>
                </div>
              </ActionForm>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
