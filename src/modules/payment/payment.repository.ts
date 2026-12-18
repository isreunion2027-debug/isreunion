import "server-only";
import { db } from "@/lib/db";
import { PaymentStatus, Prisma, type PaymentProvider } from "@/generated/prisma/client";

/** Payment statuses that block a new submission (already waiting, or already paid). */
export const BLOCKING_PAYMENT_STATUSES: PaymentStatus[] = [
  PaymentStatus.PENDING,
  PaymentStatus.PROCESSING,
  PaymentStatus.PAID,
];

const registrationWithLatestPayment = {
  id: true,
  registrationCode: true,
  name: true,
  batch: true,
  phone: true,
  guestCount: true,
  totalAmount: true,
  status: true,
  statusNote: true,
  payments: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { provider: true, transactionId: true, status: true, rejectionReason: true, createdAt: true },
  },
} satisfies Prisma.RegistrationSelect;

export type RegistrationWithLatestPayment = Prisma.RegistrationGetPayload<{
  select: typeof registrationWithLatestPayment;
}>;

export async function findRegistrationByCode(code: string): Promise<RegistrationWithLatestPayment | null> {
  return db().registration.findUnique({ where: { registrationCode: code }, select: registrationWithLatestPayment });
}

export async function findRegistrationById(id: string): Promise<RegistrationWithLatestPayment> {
  return db().registration.findUniqueOrThrow({ where: { id }, select: registrationWithLatestPayment });
}

export async function getActivePaymentMethods() {
  return db().paymentMethod.findMany({
    where: { isActive: true, provider: { in: ["BKASH", "NAGAD", "ROCKET", "BANK"] } },
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    select: {
      provider: true,
      label: true,
      accountNumber: true,
      accountName: true,
      accountType: true,
      instructions: true,
    },
  });
}

export async function isPaymentMethodActive(provider: PaymentProvider): Promise<boolean> {
  const m = await db().paymentMethod.findUnique({ where: { provider }, select: { isActive: true } });
  return m?.isActive === true;
}

export class PaymentNotAllowedError extends Error {}
export class DuplicateTransactionError extends Error {}

/**
 * Record a manual payment submission atomically.
 * - A transaction-scoped advisory lock on the registration serialises double submissions.
 * - The registration must still be PENDING and have no payment waiting or paid.
 * - The amount is copied from the registration — the client never sends an amount.
 * - (provider, transactionId) is unique in the database: the same TrxID can never be reused.
 */
export async function createManualPayment(input: {
  registrationId: string;
  provider: PaymentProvider;
  transactionId: string;
  senderNumber: string;
}) {
  try {
    return await db().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${"payment:" + input.registrationId}))`;

      const reg = await tx.registration.findUniqueOrThrow({
        where: { id: input.registrationId },
        select: { status: true, totalAmount: true },
      });
      if (reg.status !== "PENDING") throw new PaymentNotAllowedError();

      const blocking = await tx.payment.findFirst({
        where: { registrationId: input.registrationId, status: { in: BLOCKING_PAYMENT_STATUSES } },
        select: { id: true },
      });
      if (blocking) throw new PaymentNotAllowedError();

      return tx.payment.create({
        data: {
          registrationId: input.registrationId,
          provider: input.provider,
          amount: reg.totalAmount,
          transactionId: input.transactionId,
          senderNumber: input.senderNumber,
          status: PaymentStatus.PENDING,
        },
        select: { id: true },
      });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002" &&
      JSON.stringify(error.meta ?? {}).includes("transactionId")
    ) {
      throw new DuplicateTransactionError();
    }
    throw error;
  }
}
