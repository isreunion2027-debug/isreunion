import "server-only";
import { db } from "@/lib/db";
import { Prisma, type PaymentStatus } from "@/generated/prisma/client";
import { AdminError } from "./admin.errors";
import type { PaymentFilter } from "./admin.validation";

export const PAGE_SIZE = 25;

/** Same advisory-lock key the member's payment submission uses, so verify/reject/submit never interleave. */
async function lockRegistration(tx: Prisma.TransactionClient, registrationId: string) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${"payment:" + registrationId}))`;
}

// ── Reads ───────────────────────────────────────────────────

export async function getDashboardStats() {
  const [byRegStatus, pending, paid, refunded, guests, recent] = await Promise.all([
    db().registration.groupBy({ by: ["status"], _count: { _all: true } }),
    db().payment.aggregate({ where: { status: "PENDING" }, _count: { _all: true }, _sum: { amount: true } }),
    db().payment.aggregate({ where: { status: { in: ["PAID", "REFUNDED"] } }, _sum: { amount: true } }),
    db().refund.aggregate({ _sum: { amount: true } }),
    db().registration.aggregate({ where: { status: "CONFIRMED" }, _sum: { guestCount: true } }),
    db().payment.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: {
        id: true,
        provider: true,
        amount: true,
        createdAt: true,
        registration: { select: { registrationCode: true, name: true } },
      },
    }),
  ]);
  const count = (s: string) => byRegStatus.find((r) => r.status === s)?._count._all ?? 0;
  const totalRegistrations = byRegStatus.reduce((n, r) => n + r._count._all, 0);
  return {
    totalRegistrations,
    confirmed: count("CONFIRMED"),
    awaiting: count("PENDING"),
    closed: count("CANCELLED") + count("REJECTED"),
    confirmedPeople: guests._sum.guestCount ?? 0,
    pendingPayments: pending._count._all,
    pendingAmount: pending._sum.amount ?? 0,
    collected: (paid._sum.amount ?? 0) - (refunded._sum.amount ?? 0),
    refunded: refunded._sum.amount ?? 0,
    oldestPending: recent,
  };
}

export async function listPayments(opts: { filter: PaymentFilter; q: string; page: number }) {
  const where: Prisma.PaymentWhereInput = {};
  if (opts.filter !== "ALL") where.status = opts.filter as PaymentStatus;
  if (opts.q) {
    const q = opts.q;
    where.OR = [
      { transactionId: { contains: q.toUpperCase() } },
      { senderNumber: { contains: q } },
      { registration: { registrationCode: { contains: q.toUpperCase() } } },
      { registration: { phone: { contains: q } } },
      { registration: { name: { contains: q, mode: "insensitive" } } },
    ];
  }
  const [total, rows] = await Promise.all([
    db().payment.count({ where }),
    db().payment.findMany({
      where,
      // Oldest first while waiting (first come, first verified); newest first otherwise
      orderBy: { createdAt: opts.filter === "PENDING" ? "asc" : "desc" },
      skip: (opts.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        provider: true,
        amount: true,
        transactionId: true,
        senderNumber: true,
        status: true,
        createdAt: true,
        registration: { select: { id: true, registrationCode: true, name: true, batch: true, phone: true, totalAmount: true } },
      },
    }),
  ]);
  return { total, rows, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getPaymentDetail(paymentId: string) {
  return db().payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      provider: true,
      amount: true,
      transactionId: true,
      senderNumber: true,
      status: true,
      rejectionReason: true,
      verifiedAt: true,
      createdAt: true,
      verifiedBy: { select: { name: true } },
      refunds: {
        orderBy: { createdAt: "asc" },
        select: { id: true, amount: true, reason: true, reference: true, createdAt: true, refundedBy: { select: { name: true } } },
      },
      registration: {
        select: {
          id: true,
          registrationCode: true,
          name: true,
          batch: true,
          department: true,
          phone: true,
          email: true,
          guestCount: true,
          feePerPerson: true,
          totalAmount: true,
          photoPath: true,
          status: true,
          statusNote: true,
          createdAt: true,
          payments: {
            orderBy: { createdAt: "desc" },
            select: { id: true, provider: true, transactionId: true, amount: true, status: true, createdAt: true },
          },
        },
      },
    },
  });
}

/** Same sender number or TrxID used on another registration — a hint for the verifier, not a block. */
export async function findRelatedPayments(paymentId: string, senderNumber: string | null, registrationId: string) {
  if (!senderNumber) return [];
  return db().payment.findMany({
    where: { id: { not: paymentId }, senderNumber, registrationId: { not: registrationId } },
    take: 10,
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, amount: true, registration: { select: { registrationCode: true, name: true } } },
  });
}

// ── Writes ──────────────────────────────────────────────────

/**
 * Verify a manual payment. Atomic: payment → PAID and registration → CONFIRMED together, or nothing.
 * Only a PENDING payment on a PENDING registration can be verified, and only once.
 */
export async function verifyPayment(paymentId: string, adminId: string) {
  return db().$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: paymentId }, select: { registrationId: true } });
    if (!p) throw new AdminError("পেমেন্ট পাওয়া যায়নি।");
    await lockRegistration(tx, p.registrationId);

    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: paymentId },
      select: { status: true, amount: true, registration: { select: { status: true, totalAmount: true } } },
    });
    if (payment.status !== "PENDING") throw new AdminError("এই পেমেন্ট আর যাচাইয়ের অপেক্ষায় নেই (হয়তো অন্য কেউ আগেই করেছেন)।");
    if (payment.registration.status !== "PENDING") throw new AdminError("রেজিস্ট্রেশনটি আর PENDING নেই।");
    if (payment.amount !== payment.registration.totalAmount) {
      throw new AdminError("পেমেন্টের পরিমাণ রেজিস্ট্রেশনের মোট টাকার সাথে মেলে না।");
    }

    const now = new Date();
    await tx.payment.update({
      where: { id: paymentId },
      data: { status: "PAID", verifiedById: adminId, verifiedAt: now, rejectionReason: null },
    });
    await tx.registration.update({
      where: { id: p.registrationId },
      data: { status: "CONFIRMED", confirmedAt: now, statusNote: null },
    });
    return { registrationId: p.registrationId, amount: payment.amount };
  });
}

/** Reject a manual payment (wrong / unknown TrxID). The registration stays PENDING so the member can pay again. */
export async function rejectPayment(paymentId: string, adminId: string, reason: string) {
  return db().$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: paymentId }, select: { registrationId: true } });
    if (!p) throw new AdminError("পেমেন্ট পাওয়া যায়নি।");
    await lockRegistration(tx, p.registrationId);

    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, select: { status: true } });
    if (payment.status !== "PENDING") throw new AdminError("এই পেমেন্ট আর যাচাইয়ের অপেক্ষায় নেই।");

    await tx.payment.update({
      where: { id: paymentId },
      data: { status: "FAILED", rejectionReason: reason, verifiedById: adminId, verifiedAt: new Date() },
    });
    return { registrationId: p.registrationId };
  });
}

/**
 * Record a refund the committee has already sent back (bKash / bank). Partial refunds are allowed;
 * the total can never exceed the payment. When fully refunded: payment → REFUNDED, registration → CANCELLED.
 */
export async function recordRefund(input: {
  paymentId: string;
  adminId: string;
  amount: number;
  reason: string;
  reference: string | null;
}) {
  return db().$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: input.paymentId }, select: { registrationId: true } });
    if (!p) throw new AdminError("পেমেন্ট পাওয়া যায়নি।");
    await lockRegistration(tx, p.registrationId);

    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: input.paymentId },
      select: { status: true, amount: true, refunds: { select: { amount: true } } },
    });
    if (payment.status !== "PAID") throw new AdminError("শুধু PAID পেমেন্ট refund করা যায়।");
    const already = payment.refunds.reduce((n, r) => n + r.amount, 0);
    const remaining = payment.amount - already;
    if (input.amount > remaining) throw new AdminError(`সর্বোচ্চ ৳${remaining} refund করা যাবে।`);

    const refund = await tx.refund.create({
      data: {
        paymentId: input.paymentId,
        amount: input.amount,
        reason: input.reason,
        reference: input.reference,
        refundedById: input.adminId,
      },
      select: { id: true },
    });
    const full = input.amount === remaining;
    if (full) {
      await tx.payment.update({ where: { id: input.paymentId }, data: { status: "REFUNDED" } });
      await tx.registration.update({
        where: { id: p.registrationId },
        data: { status: "CANCELLED", statusNote: `Refunded: ${input.reason}` },
      });
    }
    return { refundId: refund.id, full, registrationId: p.registrationId };
  });
}
