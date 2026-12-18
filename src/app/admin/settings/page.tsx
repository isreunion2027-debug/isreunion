import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import { ActionForm, FieldError, SubmitButton } from "@/components/admin/action-form";
import { Card, PageHeader, fmtDate, inputClass, labelClass } from "@/components/admin/ui";
import { getEventSettingsForAdmin } from "@/modules/admin/admin-settings.service";
import { toDhakaInputValue } from "@/modules/admin/admin.validation";
import { can } from "@/modules/authentication/permissions";
import { updateEventSettingsAction, updateFeeSettingsAction } from "@/server/actions/admin/settings.actions";
import { requireAdminPage } from "@/server/dal/auth.dal";

export const metadata: Metadata = { title: "Event & fee" };

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      <FieldError name={id} />
    </div>
  );
}

export default async function AdminSettingsPage() {
  const admin = await requireAdminPage();
  const canEvent = can(admin.role, "settings.event");
  const canFee = can(admin.role, "settings.fee");
  if (!canEvent && !canFee) forbidden();
  const s = await getEventSettingsForAdmin();

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Settings" title="ইভেন্ট ও ফি">
        <span className="text-xs text-muted">শেষ পরিবর্তন: {fmtDate(s.updatedAt)}</span>
      </PageHeader>

      <div className="grid gap-6">
        {canEvent ? (
          <Card title="ইভেন্টের তথ্য">
            <ActionForm action={updateEventSettingsAction} label="Event details">
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="eventName" label="ইভেন্টের নাম">
                  <input id="eventName" name="eventName" defaultValue={s.eventName} required maxLength={120} className={inputClass} />
                </Field>
                <Field id="eventDate" label="তারিখ ও সময় (বাংলাদেশ সময়)">
                  <input id="eventDate" name="eventDate" type="datetime-local" defaultValue={toDhakaInputValue(s.eventDate)} required className={inputClass} />
                </Field>
                <Field id="tagline" label="Tagline">
                  <input id="tagline" name="tagline" defaultValue={s.tagline ?? ""} maxLength={200} className={inputClass} />
                </Field>
                <Field id="venue" label="ভেন্যু">
                  <input id="venue" name="venue" defaultValue={s.venue} required maxLength={200} className={inputClass} />
                </Field>
                <Field id="contactPhone" label="যোগাযোগ নম্বর">
                  <input id="contactPhone" name="contactPhone" defaultValue={s.contactPhone ?? ""} inputMode="tel" className={inputClass} />
                </Field>
                <Field id="contactEmail" label="যোগাযোগ ইমেইল">
                  <input id="contactEmail" name="contactEmail" type="email" defaultValue={s.contactEmail ?? ""} className={inputClass} />
                </Field>
              </div>
              <SubmitButton className="mt-4">Save event details</SubmitButton>
            </ActionForm>
          </Card>
        ) : null}

        {canFee ? (
          <Card title="ফি ও রেজিস্ট্রেশন">
            <p className="mb-4 text-xs text-muted">
              ফি বদলালে শুধু নতুন রেজিস্ট্রেশনে প্রযোজ্য হবে। আগের রেজিস্ট্রেশনগুলো তাদের সময়ের ফি-ই রাখবে।
            </p>
            <ActionForm action={updateFeeSettingsAction} label="Fee and registration" confirm="ফি / রেজিস্ট্রেশন সেটিংস পরিবর্তন করবেন?">
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="feePerPerson" label="জনপ্রতি ফি (৳)">
                  <input id="feePerPerson" name="feePerPerson" type="number" min={0} max={100000} defaultValue={s.feePerPerson} required className={inputClass} />
                </Field>
                <Field id="maxGuests" label="সর্বোচ্চ লোক (সদস্যসহ)">
                  <input id="maxGuests" name="maxGuests" type="number" min={1} max={20} defaultValue={s.maxGuests} required className={inputClass} />
                </Field>
                <Field id="registrationDeadline" label="শেষ সময় (খালি = কোনো সীমা নেই)">
                  <input
                    id="registrationDeadline"
                    name="registrationDeadline"
                    type="datetime-local"
                    defaultValue={toDhakaInputValue(s.registrationDeadline)}
                    className={inputClass}
                  />
                </Field>
                <div className="flex items-center gap-2 pt-5">
                  <input id="registrationOpen" name="registrationOpen" type="checkbox" defaultChecked={s.registrationOpen} className="size-4" />
                  <label htmlFor="registrationOpen" className="text-sm font-bold text-navy">
                    রেজিস্ট্রেশন চালু
                  </label>
                </div>
              </div>
              <SubmitButton className="mt-4">Save fee settings</SubmitButton>
            </ActionForm>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
