"use server";

import { refresh, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/constants";
import { updateEventSettings, updateFeeSettings, updatePaymentMethod } from "@/modules/admin/admin-settings.service";
import {
  eventSettingsSchema,
  feeSettingsSchema,
  fieldErrors,
  formToObject,
  paymentMethodSchema,
} from "@/modules/admin/admin.validation";
import { audit } from "@/server/services/audit.service";
import { guarded, type AdminActionResult } from "./guard";

export async function updateEventSettingsAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("settings.event", async (admin) => {
    const parsed = eventSettingsSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "ফর্মটি ঠিক করুন।", fieldErrors: fieldErrors(parsed.error) };

    const changes = await updateEventSettings(admin.id, parsed.data);
    await audit({ actorId: admin.id, action: "settings.event.update", targetType: "event_settings", targetId: "1", metadata: changes });
    updateTag(CACHE_TAGS.eventSettings); // public pages show the new values immediately
    return { ok: true, message: "ইভেন্টের তথ্য সংরক্ষণ হয়েছে।" };
  });
}

export async function updateFeeSettingsAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("settings.fee", async (admin) => {
    const parsed = feeSettingsSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "ফর্মটি ঠিক করুন।", fieldErrors: fieldErrors(parsed.error) };

    const changes = await updateFeeSettings(admin.id, parsed.data);
    await audit({ actorId: admin.id, action: "settings.fee.update", targetType: "event_settings", targetId: "1", metadata: changes });
    updateTag(CACHE_TAGS.eventSettings);
    return { ok: true, message: "ফি ও রেজিস্ট্রেশন সেটিংস সংরক্ষণ হয়েছে। নতুন ফি শুধু নতুন রেজিস্ট্রেশনে প্রযোজ্য।" };
  });
}

export async function updatePaymentMethodAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("settings.paymentMethods", async (admin) => {
    const parsed = paymentMethodSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "ফর্মটি ঠিক করুন।", fieldErrors: fieldErrors(parsed.error) };

    const changes = await updatePaymentMethod(parsed.data);
    // Account numbers decide where members send money — always audited with old and new value
    await audit({
      actorId: admin.id,
      action: "settings.payment_method.update",
      targetType: "payment_method",
      targetId: parsed.data.provider,
      metadata: changes,
    });
    refresh();
    return { ok: true, message: `${parsed.data.label} সংরক্ষণ হয়েছে।` };
  });
}
