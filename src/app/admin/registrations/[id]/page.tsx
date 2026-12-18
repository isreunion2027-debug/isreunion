import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, FieldError, SubmitButton } from "@/components/admin/action-form";
import { Card, Facts, PageHeader, PROVIDER_LABEL, StatusBadge, TableWrap, fmtDate, inputClass, labelClass } from "@/components/admin/ui";
import { formatTaka } from "@/lib/utils";
import { getRegistrationDetail } from "@/modules/admin/admin-registration.service";
import { can } from "@/modules/authentication/permissions";
import { closeRegistrationAction } from "@/server/actions/admin/registrations.actions";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Registration" };

export default async function AdminRegistrationDetailPage({ params }: PageProps<"/admin/registrations/[id]">) {
  const admin = await requirePagePermission("registrations.view");
  const { id } = await params;
  const r = await getRegistrationDetail(id);
  if (!r) notFound();

  const open = r.status === "PENDING" || r.status === "CONFIRMED";
  const hasPaid = r.payments.some((p) => p.status === "PAID");
  const canClose = can(admin.role, "registrations.manage") && open;
  const showPayments = can(admin.role, "payments.view");

  return (
    <div className="max-w-5xl">
      <p className="mb-3 text-sm">
        <Link href="/admin/registrations" className="font-bold text-navy hover:underline">
          ← Registrations
        </Link>
      </p>
      <PageHeader eyebrow="Registration" title={r.registrationCode}>
        <StatusBadge status={r.status} />
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="grid content-start gap-5">
          <Card title="সদস্য">
            <div className="flex flex-wrap gap-5">
              {r.photoPath ? (
                // eslint-disable-next-line @next/next/no-img-element -- private, auth-protected image route
                <img
                  src={`/api/admin/registrations/${r.id}/photo`}
                  alt={`${r.name}-এর ছবি`}
                  width={140}
                  height={140}
                  className="size-[140px] rounded-xl border border-line object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <Facts
                  rows={[
                    ["Name", r.name],
                    ["Batch", r.batch],
                    ["Department", r.department],
                    ["Phone", <span key="p" className="font-mono">{r.phone}</span>],
                    ["Email", r.email],
                    ["People", `${r.guestCount} জন (সদস্যসহ)`],
                    ["Fee", `${r.guestCount} × ${formatTaka(r.feePerPerson)} = ${formatTaka(r.totalAmount)}`],
                    ["Registered", fmtDate(r.createdAt)],
                    ["Confirmed", fmtDate(r.confirmedAt)],
                    ["Note", r.statusNote],
                  ]}
                />
              </div>
            </div>
          </Card>

          {showPayments ? (
            <div>
              <h2 className="mb-3 text-lg font-extrabold text-navy">পেমেন্ট</h2>
              {r.payments.length === 0 ? (
                <p className="text-sm text-muted">এখনো কোনো পেমেন্ট জমা হয়নি।</p>
              ) : (
                <TableWrap>
                  <thead>
                    <tr>
                      <th>Submitted</th>
                      <th>Method</th>
                      <th>TrxID</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {r.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="whitespace-nowrap text-xs text-muted">{fmtDate(p.createdAt)}</td>
                        <td>{PROVIDER_LABEL[p.provider]}</td>
                        <td className="font-mono">{p.transactionId}</td>
                        <td>{formatTaka(p.amount)}</td>
                        <td>
                          <StatusBadge status={p.status} />
                          {p.rejectionReason ? <div className="text-xs text-muted">{p.rejectionReason}</div> : null}
                        </td>
                        <td>
                          <Link href={`/admin/payments/${p.id}`} className="font-bold text-navy hover:underline">
                            Open →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
              )}
            </div>
          ) : null}
        </div>

        {canClose ? (
          <aside>
            <Card title="রেজিস্ট্রেশন বন্ধ করুন">
              {hasPaid ? (
                <p className="text-sm text-muted">
                  এই রেজিস্ট্রেশনের পেমেন্ট verified। বাতিল করতে আগে পেমেন্ট পেজ থেকে refund রেকর্ড করুন (পুরো refund হলে নিজে থেকেই বাতিল হবে)।
                </p>
              ) : (
                <ActionForm action={closeRegistrationAction} label="Close registration" confirm="রেজিস্ট্রেশনটি বন্ধ করবেন? এটি ফেরানো যাবে না।">
                  <input type="hidden" name="registrationId" value={r.id} />
                  <div className="grid gap-3">
                    <div>
                      <label htmlFor="close-status" className={labelClass}>
                        ধরন
                      </label>
                      <select id="close-status" name="status" className={inputClass} defaultValue="CANCELLED">
                        <option value="CANCELLED">Cancel (সদস্য আসবেন না / নিজে বাতিল করেছেন)</option>
                        <option value="REJECTED">Reject (যোগ্য নন / ভুল তথ্য)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="close-reason" className={labelClass}>
                        কারণ (সদস্য status পেজে দেখবেন)
                      </label>
                      <textarea id="close-reason" name="reason" required minLength={5} maxLength={300} rows={3} className={inputClass} />
                      <FieldError name="reason" />
                    </div>
                    <SubmitButton variant="danger">Close registration</SubmitButton>
                  </div>
                </ActionForm>
              )}
            </Card>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
