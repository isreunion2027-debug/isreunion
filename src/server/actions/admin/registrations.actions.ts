"use server";

import { refresh } from "next/cache";
import { closeRegistration } from "@/modules/admin/admin-registration.service";
import { closeRegistrationSchema, fieldErrors, formToObject } from "@/modules/admin/admin.validation";
import { audit } from "@/server/services/audit.service";
import { guarded, type AdminActionResult } from "./guard";

export async function closeRegistrationAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("registrations.manage", async (admin) => {
    const parsed = closeRegistrationSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "ফর্মটি ঠিক করুন।", fieldErrors: fieldErrors(parsed.error) };

    const r = await closeRegistration(parsed.data);
    await audit({
      actorId: admin.id,
      action: parsed.data.status === "CANCELLED" ? "registration.cancel" : "registration.reject",
      targetType: "registration",
      targetId: parsed.data.registrationId,
      metadata: { reason: parsed.data.reason, cancelledPayments: r.cancelledPayments },
    });
    refresh();
    return { ok: true, message: parsed.data.status === "CANCELLED" ? "রেজিস্ট্রেশন বাতিল করা হয়েছে।" : "রেজিস্ট্রেশন reject করা হয়েছে।" };
  });
}
