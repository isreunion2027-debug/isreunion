/**
 * Safe views returned to the browser. They never contain phone, email, photo path,
 * internal ids or the full sender number.
 */

export type PublicPaymentMethod = {
  provider: "BKASH" | "NAGAD" | "ROCKET" | "BANK";
  label: string;
  accountNumber: string;
  accountName: string | null;
  accountType: string | null;
  instructions: string | null;
};

export type RegistrationStatusView = {
  registrationCode: string;
  name: string;
  batch: string;
  guestCount: number;
  totalAmount: number;
  status: "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED";
  statusNote: string | null;
  latestPayment: {
    provider: string;
    transactionId: string;
    status: "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED";
    rejectionReason: string | null;
    submittedAtIso: string;
  } | null;
  /** True when the member may submit a (new) payment now. */
  canPay: boolean;
};

export type LookupResult =
  | { ok: true; registration: RegistrationStatusView; methods: PublicPaymentMethod[] }
  | { ok: false; error: string; fieldErrors?: Partial<Record<"code" | "phone", string>> };

export type PaymentSubmitResult =
  | { ok: true; registration: RegistrationStatusView }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<"provider" | "transactionId" | "senderNumber", string>>;
    };

export class PaymentError extends Error {
  constructor(
    message: string,
    public readonly field?: "provider" | "transactionId" | "senderNumber",
  ) {
    super(message);
    this.name = "PaymentError";
  }
}
