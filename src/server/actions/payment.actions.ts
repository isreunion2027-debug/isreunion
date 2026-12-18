"use server";

import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/security";
import {
  NOT_FOUND_MESSAGE,
  findOwnRegistration,
  listPaymentMethods,
  submitManualPayment,
  toStatusView,
} from "@/modules/payment/payment.service";
import { PaymentError, type LookupResult, type PaymentSubmitResult } from "@/modules/payment/payment.types";
import { lookupSchema, paymentSubmitSchema } from "@/modules/payment/payment.validation";

const GENERIC_ERROR = "এই মুহূর্তে অনুরোধটি সম্পন্ন করা যায়নি। একটু পরে আবার চেষ্টা করুন।";

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

const tooMany = (sec: number) => `অনেকবার চেষ্টা করা হয়েছে। ${Math.max(1, Math.ceil(sec / 60))} মিনিট পর আবার চেষ্টা করুন।`;

/** Look up own registration (code + phone). Used by the payment page and the status page. */
export async function lookupRegistrationAction(formData: FormData): Promise<LookupResult> {
  const limited = await rateLimit("statusLookup", await getClientIp());
  if (!limited.success) return { ok: false, error: tooMany(limited.retryAfterSec) };

  const parsed = lookupSchema.safeParse({ code: str(formData, "code"), phone: str(formData, "phone") });
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"code" | "phone", string>> = {};
    for (const i of parsed.error.issues) {
      const k = i.path[0];
      if ((k === "code" || k === "phone") && !fieldErrors[k]) fieldErrors[k] = i.message;
    }
    return { ok: false, error: "তথ্যগুলো আবার দেখুন।", fieldErrors };
  }

  try {
    const reg = await findOwnRegistration(parsed.data.code, parsed.data.phone);
    if (!reg) return { ok: false, error: NOT_FOUND_MESSAGE };
    const view = toStatusView(reg);
    return { ok: true, registration: view, methods: view.canPay ? await listPaymentMethods() : [] };
  } catch (error) {
    logger.error("registration lookup failed", { error: String(error) });
    return { ok: false, error: GENERIC_ERROR };
  }
}

/** Member submits a manual payment (bKash/Nagad/Rocket/Bank TrxID). An admin verifies it later. */
export async function submitPaymentAction(formData: FormData): Promise<PaymentSubmitResult> {
  const limited = await rateLimit("paymentSubmit", await getClientIp());
  if (!limited.success) return { ok: false, error: tooMany(limited.retryAfterSec) };

  const parsed = paymentSubmitSchema.safeParse({
    code: str(formData, "code"),
    phone: str(formData, "phone"),
    provider: str(formData, "provider"),
    transactionId: str(formData, "transactionId"),
    senderNumber: str(formData, "senderNumber"),
  });
  if (!parsed.success) {
    const fieldErrors: NonNullable<Extract<PaymentSubmitResult, { ok: false }>["fieldErrors"]> = {};
    for (const i of parsed.error.issues) {
      const k = i.path[0];
      if ((k === "provider" || k === "transactionId" || k === "senderNumber") && !fieldErrors[k]) {
        fieldErrors[k] = i.message;
      } else if (k === "code" || k === "phone") {
        return { ok: false, error: NOT_FOUND_MESSAGE };
      }
    }
    return { ok: false, error: "পেমেন্টের তথ্যগুলো আবার দেখুন।", fieldErrors };
  }

  try {
    const registration = await submitManualPayment(parsed.data);
    logger.info("manual payment submitted", { registrationCode: registration.registrationCode });
    return { ok: true, registration };
  } catch (error) {
    if (error instanceof PaymentError) {
      return {
        ok: false,
        error: error.message,
        fieldErrors: error.field ? { [error.field]: error.message } : undefined,
      };
    }
    logger.error("payment submission failed", { error: String(error) });
    return { ok: false, error: GENERIC_ERROR };
  }
}
