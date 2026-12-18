import "server-only";
import { timingSafeEqual } from "node:crypto";
import {
  DuplicateTransactionError,
  PaymentNotAllowedError,
  createManualPayment,
  findRegistrationByCode,
  findRegistrationById,
  getActivePaymentMethods,
  isPaymentMethodActive,
  type RegistrationWithLatestPayment,
} from "./payment.repository";
import { PaymentError, type PublicPaymentMethod, type RegistrationStatusView } from "./payment.types";
import type { PaymentSubmitData } from "./payment.validation";

export const NOT_FOUND_MESSAGE = "এই Registration Code ও মোবাইল নম্বরে কোনো রেজিস্ট্রেশন পাওয়া যায়নি।";

/** Show only the start and end of a transaction ID. */
function maskTransactionId(id: string): string {
  if (id.length <= 6) return id[0] + "•••" + id.slice(-1);
  return id.slice(0, 3) + "•••" + id.slice(-3);
}

function samePhone(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function toStatusView(reg: RegistrationWithLatestPayment): RegistrationStatusView {
  const latest = reg.payments[0] ?? null;
  const canPay =
    reg.status === "PENDING" && (latest === null || latest.status === "FAILED" || latest.status === "CANCELLED");
  return {
    registrationCode: reg.registrationCode,
    name: reg.name,
    batch: reg.batch,
    guestCount: reg.guestCount,
    totalAmount: reg.totalAmount,
    status: reg.status,
    statusNote: reg.statusNote,
    latestPayment: latest
      ? {
          provider: latest.provider,
          transactionId: maskTransactionId(latest.transactionId),
          status: latest.status,
          rejectionReason: latest.rejectionReason,
          submittedAtIso: latest.createdAt.toISOString(),
        }
      : null,
    canPay,
  };
}

/**
 * Find a registration by code AND phone. A wrong code and a wrong phone give the same answer,
 * so the lookup can't be used to learn whether a code or a phone number exists.
 */
export async function findOwnRegistration(code: string, phone: string): Promise<RegistrationWithLatestPayment | null> {
  const reg = await findRegistrationByCode(code);
  if (!reg || !samePhone(reg.phone, phone)) return null;
  return reg;
}

export async function listPaymentMethods(): Promise<PublicPaymentMethod[]> {
  const methods = await getActivePaymentMethods();
  return methods.map((m) => ({ ...m, provider: m.provider as PublicPaymentMethod["provider"] }));
}

/** Member submits a manual payment (TrxID). Returns the refreshed status view. */
export async function submitManualPayment(data: PaymentSubmitData): Promise<RegistrationStatusView> {
  const reg = await findOwnRegistration(data.code, data.phone);
  if (!reg) throw new PaymentError(NOT_FOUND_MESSAGE);

  if (!(await isPaymentMethodActive(data.provider))) {
    throw new PaymentError("এই পেমেন্ট পদ্ধতি এখন চালু নেই।", "provider");
  }

  try {
    await createManualPayment({
      registrationId: reg.id,
      provider: data.provider,
      transactionId: data.transactionId,
      senderNumber: data.senderNumber,
    });
  } catch (error) {
    if (error instanceof DuplicateTransactionError) {
      throw new PaymentError("এই Transaction ID আগেই জমা দেওয়া হয়েছে। সঠিক Transaction ID দিন।", "transactionId");
    }
    if (error instanceof PaymentNotAllowedError) {
      throw new PaymentError("এই রেজিস্ট্রেশনের জন্য এখন নতুন পেমেন্ট জমা দেওয়া যাবে না। স্ট্যাটাস দেখুন।");
    }
    throw error;
  }

  return toStatusView(await findRegistrationById(reg.id));
}
