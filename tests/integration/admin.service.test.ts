/**
 * Admin payment control rules, against the LOCAL development database (prisma dev).
 * Uses phone numbers 019990003xx and admin emails it-admin-*@reunion.test; removes everything it creates.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { recordRefund, rejectPayment, verifyPayment } from "@/modules/admin/admin-payment.service";
import { closeRegistration } from "@/modules/admin/admin-registration.service";
import { changeRole, createAdmin, disableAdmin, resetTwoFactor } from "@/modules/admin/admin-users.service";
import { AdminError } from "@/modules/admin/admin.errors";
import { feeSettingsSchema, paymentMethodSchema } from "@/modules/admin/admin.validation";
import { submitManualPayment } from "@/modules/payment/payment.service";
import { paymentSubmitSchema } from "@/modules/payment/payment.validation";
import { registerMember } from "@/modules/registration/registration.service";
import { registrationSchema } from "@/modules/registration/registration.validation";
import { verifyPassword } from "@/modules/authentication/password";

const PREFIX = "019990003";
const EMAIL = (s: string) => `it-admin-${s}@reunion.test`;

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Integration tests may only run against a local database");
}

let adminId = "";
let trx = 0;

async function registeredAndPaid(suffix: string, guests = "2") {
  const reg = await registerMember(
    registrationSchema.parse({
      name: "Admin Test",
      batch: "2012-13",
      department: "CSE",
      phone: PREFIX + suffix,
      email: "",
      guestCount: guests,
      website: "",
    }),
    null,
  );
  await submitManualPayment(
    paymentSubmitSchema.parse({
      code: reg.registrationCode,
      phone: PREFIX + suffix,
      provider: "BKASH",
      transactionId: `ITADM${Date.now().toString(36).toUpperCase()}${trx++}`,
      senderNumber: "01811111111",
    }),
  );
  const row = await db().registration.findUniqueOrThrow({
    where: { registrationCode: reg.registrationCode },
    select: { id: true, payments: { select: { id: true } } },
  });
  return { registrationId: row.id, paymentId: row.payments[0].id };
}

async function cleanup() {
  const regs = await db().registration.findMany({ where: { phone: { startsWith: PREFIX } }, select: { id: true } });
  const ids = regs.map((r) => r.id);
  await db().refund.deleteMany({ where: { payment: { registrationId: { in: ids } } } });
  await db().payment.deleteMany({ where: { registrationId: { in: ids } } });
  await db().registration.deleteMany({ where: { id: { in: ids } } });
  const users = await db().user.findMany({ where: { email: { startsWith: "it-admin-" } }, select: { id: true } });
  await db().auditLog.deleteMany({ where: { actorId: { in: users.map((u) => u.id) } } });
  await db().user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
}

let savedBkash: { isActive: boolean; accountNumber: string } | null = null;

beforeAll(async () => {
  await cleanup();
  await db().eventSettings.update({ where: { id: 1 }, data: { registrationOpen: true, maxGuests: 4, feePerPerson: 1000 } });
  savedBkash = await db().paymentMethod.findUnique({ where: { provider: "BKASH" }, select: { isActive: true, accountNumber: true } });
  await db().paymentMethod.update({ where: { provider: "BKASH" }, data: { isActive: true, accountNumber: "01700000000" } });
  adminId = (await createAdmin({ name: "IT Finance", email: EMAIL("fin"), role: "FINANCE_MANAGER" })).userId;
});

afterAll(async () => {
  await cleanup();
  if (savedBkash) await db().paymentMethod.update({ where: { provider: "BKASH" }, data: savedBkash });
  await db().$disconnect();
});

describe("verify / reject", () => {
  it("verify confirms payment and registration together", async () => {
    const { registrationId, paymentId } = await registeredAndPaid("01");
    const r = await verifyPayment(paymentId, adminId);
    expect(r.amount).toBe(2000);
    const reg = await db().registration.findUniqueOrThrow({ where: { id: registrationId }, include: { payments: true } });
    expect(reg.status).toBe("CONFIRMED");
    expect(reg.confirmedAt).not.toBeNull();
    expect(reg.payments[0].status).toBe("PAID");
    expect(reg.payments[0].verifiedById).toBe(adminId);
    await expect(verifyPayment(paymentId, adminId)).rejects.toBeInstanceOf(AdminError);
    await expect(rejectPayment(paymentId, adminId, "too late now")).rejects.toBeInstanceOf(AdminError);
  });

  it("two admins verifying at the same moment: exactly one wins", async () => {
    const { paymentId } = await registeredAndPaid("02");
    const results = await Promise.allSettled([verifyPayment(paymentId, adminId), verifyPayment(paymentId, adminId)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });

  it("reject keeps the registration open so the member can pay again", async () => {
    const { registrationId, paymentId } = await registeredAndPaid("03");
    await rejectPayment(paymentId, adminId, "TrxID not found in statement");
    const reg = await db().registration.findUniqueOrThrow({ where: { id: registrationId }, include: { payments: true } });
    expect(reg.status).toBe("PENDING");
    expect(reg.payments[0].status).toBe("FAILED");
    expect(reg.payments[0].rejectionReason).toBe("TrxID not found in statement");
  });

  it("refuses to verify when the amount does not match the registration", async () => {
    const { paymentId } = await registeredAndPaid("04");
    await db().payment.update({ where: { id: paymentId }, data: { amount: 1 } });
    await expect(verifyPayment(paymentId, adminId)).rejects.toThrow(/মেলে না/);
  });
});

describe("refunds", () => {
  it("partial then full refund; never more than paid", async () => {
    const { registrationId, paymentId } = await registeredAndPaid("05");
    await expect(recordRefund({ paymentId, adminId, amount: 500, reason: "early", reference: null })).rejects.toBeInstanceOf(AdminError); // not PAID yet
    await verifyPayment(paymentId, adminId);

    const part = await recordRefund({ paymentId, adminId, amount: 500, reason: "one guest cancelled", reference: "R1" });
    expect(part.full).toBe(false);
    await expect(recordRefund({ paymentId, adminId, amount: 1501, reason: "too much", reference: null })).rejects.toThrow(/1500/);

    const rest = await recordRefund({ paymentId, adminId, amount: 1500, reason: "member cannot come", reference: "R2" });
    expect(rest.full).toBe(true);
    const reg = await db().registration.findUniqueOrThrow({ where: { id: registrationId }, include: { payments: true } });
    expect(reg.status).toBe("CANCELLED");
    expect(reg.payments[0].status).toBe("REFUNDED");
    await expect(recordRefund({ paymentId, adminId, amount: 1, reason: "again again", reference: null })).rejects.toBeInstanceOf(AdminError);
  });
});

describe("closing a registration", () => {
  it("cancels waiting payments with it", async () => {
    const { registrationId } = await registeredAndPaid("06");
    const r = await closeRegistration({ registrationId, status: "REJECTED", reason: "not an alumnus" });
    expect(r.cancelledPayments).toBe(1);
    const reg = await db().registration.findUniqueOrThrow({ where: { id: registrationId }, include: { payments: true } });
    expect(reg.status).toBe("REJECTED");
    expect(reg.payments[0].status).toBe("CANCELLED");
    await expect(closeRegistration({ registrationId, status: "CANCELLED", reason: "again!" })).rejects.toBeInstanceOf(AdminError);
  });

  it("refuses while a verified payment exists (refund first)", async () => {
    const { registrationId, paymentId } = await registeredAndPaid("07");
    await verifyPayment(paymentId, adminId);
    await expect(closeRegistration({ registrationId, status: "CANCELLED", reason: "member asked" })).rejects.toThrow(/refund/);
  });
});

describe("admin users", () => {
  it("creates an admin with a hashed one-time password", async () => {
    const r = await createAdmin({ name: "IT New", email: EMAIL("new"), role: "EVENT_MANAGER" });
    const acc = await db().account.findFirstOrThrow({ where: { userId: r.userId, providerId: "credential" } });
    expect(acc.password).not.toContain(r.temporaryPassword);
    expect(acc.password).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(acc.password!, r.temporaryPassword)).toBe(true);
    await expect(createAdmin({ name: "Dup", email: EMAIL("new"), role: "ADMIN" })).rejects.toBeInstanceOf(AdminError);
  });

  it("cannot act on yourself, and the last super admin is protected", async () => {
    const sa = await createAdmin({ name: "IT Super", email: EMAIL("sa"), role: "SUPER_ADMIN" });
    await expect(changeRole(sa.userId, sa.userId, "ADMIN")).rejects.toThrow(/নিজের/);
    await expect(disableAdmin(sa.userId, sa.userId, "nope")).rejects.toThrow(/নিজের/);
    await expect(resetTwoFactor(sa.userId, sa.userId)).rejects.toThrow(/নিজের/);

    // With other active super admins (e.g. the seeded one) demoting works; it would fail if it were the last one
    const others = await db().user.count({ where: { role: "SUPER_ADMIN", banned: false, id: { not: sa.userId } } });
    if (others === 0) {
      await expect(changeRole(adminId, sa.userId, "ADMIN")).rejects.toThrow(/শেষ সক্রিয় Super Admin/);
    } else {
      await expect(changeRole(adminId, sa.userId, "ADMIN")).resolves.toEqual({ from: "SUPER_ADMIN", to: "ADMIN" });
    }
  });

  it("disabling signs the admin out everywhere", async () => {
    const u = await createAdmin({ name: "IT Disable", email: EMAIL("dis"), role: "ADMIN" });
    await db().session.create({
      data: { id: "it-sess-1", userId: u.userId, token: "it-token-1", expiresAt: new Date(Date.now() + 3600_000) },
    });
    await disableAdmin(adminId, u.userId, "left the committee");
    expect(await db().session.count({ where: { userId: u.userId } })).toBe(0);
    expect((await db().user.findUniqueOrThrow({ where: { id: u.userId } })).banned).toBe(true);
  });
});

describe("settings validation", () => {
  it("cannot activate a wallet with a placeholder or wrong number", () => {
    const base = { provider: "BKASH", label: "bKash", accountName: "", accountType: "", instructions: "", sortOrder: "1" };
    expect(paymentMethodSchema.safeParse({ ...base, accountNumber: "NOT SET", isActive: "on" }).success).toBe(false);
    expect(paymentMethodSchema.safeParse({ ...base, accountNumber: "NOT SET" }).success).toBe(true);
    const ok = paymentMethodSchema.parse({ ...base, accountNumber: "+880 1712-345678", isActive: "on" });
    expect(ok.accountNumber).toBe("01712345678");
    expect(ok.isActive).toBe(true);
    expect(
      paymentMethodSchema.safeParse({ ...base, provider: "BANK", accountNumber: "NOT SET", isActive: "on" }).success,
    ).toBe(false);
  });

  it("reads deadlines as Bangladesh time", () => {
    const r = feeSettingsSchema.parse({ feePerPerson: "1500", maxGuests: "3", registrationDeadline: "2026-12-15T23:59" });
    expect(r.registrationDeadline?.toISOString()).toBe("2026-12-15T17:59:00.000Z");
    expect(r.registrationOpen).toBe(false);
    expect(feeSettingsSchema.parse({ feePerPerson: "0", maxGuests: "1", registrationDeadline: "" }).registrationDeadline).toBeNull();
    expect(feeSettingsSchema.safeParse({ feePerPerson: "-1", maxGuests: "1", registrationDeadline: "" }).success).toBe(false);
  });
});
