import type { Metadata } from "next";
import { ActionForm, FieldError, SubmitButton } from "@/components/admin/action-form";
import { Card, PageHeader, PROVIDER_LABEL, inputClass, labelClass } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import { listPaymentMethodsForAdmin } from "@/modules/admin/admin-settings.service";
import { updatePaymentMethodAction } from "@/server/actions/admin/settings.actions";
import { requirePagePermission } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Payment methods" };

export default async function AdminPaymentMethodsPage() {
  await requirePagePermission("settings.paymentMethods");
  const methods = await listPaymentMethodsForAdmin();

  return (
    <div className="max-w-4xl">
      <PageHeader eyebrow="Settings" title="পেমেন্ট পদ্ধতি" />
      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        ⚠ সদস্যরা এই নম্বরেই টাকা পাঠাবেন। প্রতিটি পরিবর্তন (আগের ও নতুন নম্বরসহ) audit log-এ রেকর্ড হয়। সেভ করার আগে নম্বর দুবার মিলিয়ে নিন।
      </div>

      <div className="grid gap-5">
        {methods.map((m) => (
          <Card key={m.provider}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-navy">{PROVIDER_LABEL[m.provider]}</h2>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-extrabold",
                  m.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700",
                )}
              >
                {m.isActive ? "Active — সদস্যরা দেখছেন" : "Inactive"}
              </span>
            </div>
            <ActionForm
              action={updatePaymentMethodAction}
              label={`${PROVIDER_LABEL[m.provider]} settings`}
              confirm={`${PROVIDER_LABEL[m.provider]}-এর তথ্য সেভ করবেন? নম্বরটি আবার মিলিয়ে নিন।`}
            >
              <input type="hidden" name="provider" value={m.provider} />
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor={`${m.provider}-label`} className={labelClass}>
                    নাম (সদস্যরা দেখবেন)
                  </label>
                  <input id={`${m.provider}-label`} name="label" defaultValue={m.label} required maxLength={40} className={inputClass} />
                  <FieldError name="label" />
                </div>
                <div>
                  <label htmlFor={`${m.provider}-number`} className={labelClass}>
                    {m.provider === "BANK" ? "Account number" : "মোবাইল নম্বর"}
                  </label>
                  <input
                    id={`${m.provider}-number`}
                    name="accountNumber"
                    defaultValue={m.accountNumber}
                    required
                    maxLength={64}
                    className={cn(inputClass, "font-mono")}
                  />
                  <FieldError name="accountNumber" />
                </div>
                <div>
                  <label htmlFor={`${m.provider}-name`} className={labelClass}>
                    Account name
                  </label>
                  <input id={`${m.provider}-name`} name="accountName" defaultValue={m.accountName ?? ""} maxLength={80} className={inputClass} />
                </div>
                <div>
                  <label htmlFor={`${m.provider}-type`} className={labelClass}>
                    ধরন (Personal / Merchant / Bank-branch)
                  </label>
                  <input id={`${m.provider}-type`} name="accountType" defaultValue={m.accountType ?? ""} maxLength={40} className={inputClass} />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor={`${m.provider}-instr`} className={labelClass}>
                    নির্দেশনা (যেমন: &quot;Send Money করুন, Reference-এ Registration Code লিখুন&quot;)
                  </label>
                  <textarea
                    id={`${m.provider}-instr`}
                    name="instructions"
                    defaultValue={m.instructions ?? ""}
                    maxLength={500}
                    rows={2}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor={`${m.provider}-order`} className={labelClass}>
                    ক্রম
                  </label>
                  <input id={`${m.provider}-order`} name="sortOrder" type="number" min={0} max={99} defaultValue={m.sortOrder} className={inputClass} />
                </div>
                <div className="flex items-center gap-2 pt-5">
                  <input id={`${m.provider}-active`} name="isActive" type="checkbox" defaultChecked={m.isActive} className="size-4" />
                  <label htmlFor={`${m.provider}-active`} className="text-sm font-bold text-navy">
                    সদস্যদের দেখান (Active)
                  </label>
                </div>
              </div>
              <SubmitButton className="mt-4">Save {PROVIDER_LABEL[m.provider]}</SubmitButton>
            </ActionForm>
          </Card>
        ))}
      </div>
    </div>
  );
}
