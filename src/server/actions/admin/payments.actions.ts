"use server";

import { refresh } from "next/cache";
import { formatTaka } from "@/lib/utils";
import { recordRefund, rejectPayment, verifyPayment } from "@/modules/admin/admin-payment.service";
import {
  fieldErrors,
  formToObject,
  refundSchema,
  rejectPaymentSchema,
  verifyPaymentSchema,
} from "@/modules/admin/admin.validation";
import { audit } from "@/server/services/audit.service";
import { guarded, type AdminActionResult } from "./guard";

export async function verifyPaymentAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("payments.verify", async (admin) => {
    const parsed = verifyPaymentSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "অবৈধ অনুরোধ।" };

    const r = await verifyPayment(parsed.data.paymentId, admin.id);
    await audit({
      actorId: admin.id,
      action: "payment.verify",
      targetType: "payment",
      targetId: parsed.data.paymentId,
      metadata: { registrationId: r.registrationId, amount: r.amount },
    });
    refresh();
    return { ok: true, message: `পেমেন্ট verified (${formatTaka(r.amount)}), রেজিস্ট্রেশন CONFIRMED।` };
  });
}

export async function rejectPaymentAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("payments.verify", async (admin) => {
    const parsed = rejectPaymentSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "ফর্মটি ঠিক করুন।", fieldErrors: fieldErrors(parsed.error) };

    const r = await rejectPayment(parsed.data.paymentId, admin.id, parsed.data.reason);
    await audit({
      actorId: admin.id,
      action: "payment.reject",
      targetType: "payment",
      targetId: parsed.data.paymentId,
      metadata: { registrationId: r.registrationId, reason: parsed.data.reason },
    });
    refresh();
    return { ok: true, message: "পেমেন্ট reject করা হয়েছে। সদস্য আবার পেমেন্ট জমা দিতে পারবেন।" };
  });
}

export async function recordRefundAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("payments.refund", async (admin) => {
    const parsed = refundSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "ফর্মটি ঠিক করুন।", fieldErrors: fieldErrors(parsed.error) };

    const r = await recordRefund({ ...parsed.data, adminId: admin.id });
    await audit({
      actorId: admin.id,
      action: "payment.refund",
      targetType: "payment",
      targetId: parsed.data.paymentId,
      metadata: {
        refundId: r.refundId,
        amount: parsed.data.amount,
        reference: parsed.data.reference,
        full: r.full,
        registrationId: r.registrationId,
      },
    });
    refresh();
    return {
      ok: true,
      message: r.full ? "পুরো refund রেকর্ড হয়েছে। রেজিস্ট্রেশন CANCELLED।" : "আংশিক refund রেকর্ড হয়েছে।",
    };
  });
}
