import "server-only";
import { db } from "@/lib/db";
import type { Prisma, RegistrationStatus } from "@/generated/prisma/client";
import { AdminError } from "./admin.errors";
import { PAGE_SIZE } from "./admin-payment.service";
import type { RegistrationFilter } from "./admin.validation";

export async function listRegistrations(opts: { filter: RegistrationFilter; q: string; page: number }) {
  const where: Prisma.RegistrationWhereInput = {};
  if (opts.filter !== "ALL") where.status = opts.filter as RegistrationStatus;
  if (opts.q) {
    const q = opts.q;
    where.OR = [
      { registrationCode: { contains: q.toUpperCase() } },
      { phone: { contains: q } },
      { name: { contains: q, mode: "insensitive" } },
      { batch: { contains: q, mode: "insensitive" } },
      { email: { contains: q.toLowerCase() } },
    ];
  }
  const [total, rows] = await Promise.all([
    db().registration.count({ where }),
    db().registration.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (opts.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        registrationCode: true,
        name: true,
        batch: true,
        department: true,
        phone: true,
        guestCount: true,
        totalAmount: true,
        status: true,
        createdAt: true,
        payments: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true, provider: true } },
      },
    }),
  ]);
  return { total, rows, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getRegistrationDetail(registrationId: string) {
  return db().registration.findUnique({
    where: { id: registrationId },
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
      confirmedAt: true,
      createdAt: true,
      payments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          provider: true,
          transactionId: true,
          senderNumber: true,
          amount: true,
          status: true,
          rejectionReason: true,
          createdAt: true,
          verifiedBy: { select: { name: true } },
        },
      },
    },
  });
}

/**
 * Cancel (member withdrew) or reject (not eligible) a registration.
 * A registration with a PAID payment must be refunded first, so money is never silently kept.
 * Any payment still waiting for verification is cancelled with it.
 */
export async function closeRegistration(input: {
  registrationId: string;
  status: "CANCELLED" | "REJECTED";
  reason: string;
}) {
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${"payment:" + input.registrationId}))`;
    const reg = await tx.registration.findUnique({
      where: { id: input.registrationId },
      select: { status: true, payments: { select: { status: true } } },
    });
    if (!reg) throw new AdminError("রেজিস্ট্রেশন পাওয়া যায়নি।");
    if (reg.status === "CANCELLED" || reg.status === "REJECTED") throw new AdminError("রেজিস্ট্রেশনটি আগেই বন্ধ করা হয়েছে।");
    if (reg.payments.some((p) => p.status === "PAID")) {
      throw new AdminError("এই রেজিস্ট্রেশনের পেমেন্ট verified। আগে পেমেন্ট পেজ থেকে refund রেকর্ড করুন।");
    }

    const cancelled = await tx.payment.updateMany({
      where: { registrationId: input.registrationId, status: { in: ["PENDING", "PROCESSING"] } },
      data: { status: "CANCELLED", rejectionReason: `Registration ${input.status.toLowerCase()}` },
    });
    await tx.registration.update({
      where: { id: input.registrationId },
      data: { status: input.status, statusNote: input.reason },
    });
    return { cancelledPayments: cancelled.count };
  });
}
