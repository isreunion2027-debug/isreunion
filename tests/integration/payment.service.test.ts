/**
 * Payment submission rules, against the LOCAL development database (prisma dev).
 * Uses phone numbers 019990001xx and removes everything it creates.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { findOwnRegistration, submitManualPayment, toStatusView } from "@/modules/payment/payment.service";
import { PaymentError } from "@/modules/payment/payment.types";
import { paymentSubmitSchema } from "@/modules/payment/payment.validation";
import { registerMember } from "@/modules/registration/registration.service";
import { registrationSchema } from "@/modules/registration/registration.validation";

const PREFIX = "019990001";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Integration tests may only run against a local database");
}

const newRegistration = (suffix: string, guests = "2") =>
  registerMember(
    registrationSchema.parse({
      name: "Pay Test",
      batch: "2010-11",
      department: "EEE",
      phone: PREFIX + suffix,
      email: "",
      guestCount: guests,
      website: "",
    }),
    null,
  );

const pay = (code: string, suffix: string, trx: string, provider = "BKASH") =>
  submitManualPayment(
    paymentSubmitSchema.parse({
      code,
      phone: PREFIX + suffix,
      provider,
      transactionId: trx,
      senderNumber: provider === "BANK" ? "Test Account" : "01811111111",
    }),
  );

async function cleanup() {
  const regs = await db().registration.findMany({ where: { phone: { startsWith: PREFIX } }, select: { id: true } });
  const ids = regs.map((r) => r.id);
  await db().payment.deleteMany({ where: { registrationId: { in: ids } } });
  await db().registration.deleteMany({ where: { id: { in: ids } } });
}

let savedMethods: Array<{ provider: "BKASH" | "NAGAD"; isActive: boolean; accountNumber: string }> = [];

beforeAll(async () => {
  await cleanup();
  await db().eventSettings.update({ where: { id: 1 }, data: { registrationOpen: true, maxGuests: 4, feePerPerson: 1000 } });
  savedMethods = (await db().paymentMethod.findMany({
    where: { provider: { in: ["BKASH", "NAGAD"] } },
    select: { provider: true, isActive: true, accountNumber: true },
  })) as typeof savedMethods;
  await db().paymentMethod.update({ where: { provider: "BKASH" }, data: { isActive: true, accountNumber: "01700000000" } });
  await db().paymentMethod.update({ where: { provider: "NAGAD" }, data: { isActive: false } });
});

afterAll(async () => {
  await cleanup();
  for (const m of savedMethods) {
    await db().paymentMethod.update({
      where: { provider: m.provider },
      data: { isActive: m.isActive, accountNumber: m.accountNumber },
    });
  }
  await db().$disconnect();
});

describe("lookup", () => {
  it("needs the right code AND the right phone", async () => {
    const reg = await newRegistration("01");
    expect(await findOwnRegistration(reg.registrationCode, PREFIX + "01")).not.toBeNull();
    expect(await findOwnRegistration(reg.registrationCode, "01700000099")).toBeNull();
    expect(await findOwnRegistration("RU26-ZZZZZZ", PREFIX + "01")).toBeNull();
  });

  it("exposes only safe fields", async () => {
    const reg = await newRegistration("02");
    const view = toStatusView((await findOwnRegistration(reg.registrationCode, PREFIX + "02"))!);
    expect(Object.keys(view).sort()).toEqual(
      ["batch", "canPay", "guestCount", "latestPayment", "name", "registrationCode", "status", "statusNote", "totalAmount"].sort(),
    );
    expect(view.canPay).toBe(true);
  });
});

describe("submitManualPayment", () => {
  it("records a PENDING payment with the amount from the database", async () => {
    const reg = await newRegistration("03", "3");
    const view = await pay(reg.registrationCode, "03", "trx 3a3b3c3d");
    expect(view.canPay).toBe(false);
    expect(view.latestPayment?.status).toBe("PENDING");
    expect(view.latestPayment?.transactionId).toBe("TRX•••C3D"); // masked
    const p = await db().payment.findFirstOrThrow({ where: { registrationId: reg.id } });
    expect(p.amount).toBe(3000);
    expect(p.transactionId).toBe("TRX3A3B3C3D");
    const r = await db().registration.findUniqueOrThrow({ where: { id: reg.id } });
    expect(r.status).toBe("PENDING"); // only an admin can confirm
  });

  it("blocks a second payment while one is waiting for verification", async () => {
    const reg = await newRegistration("04");
    await pay(reg.registrationCode, "04", "TRX4444444");
    await expect(pay(reg.registrationCode, "04", "TRX4444445")).rejects.toBeInstanceOf(PaymentError);
  });

  it("never accepts the same transaction ID twice (even for another registration)", async () => {
    const a = await newRegistration("05");
    const b = await newRegistration("06");
    await pay(a.registrationCode, "05", "DUPTRX0001");
    await expect(pay(b.registrationCode, "06", "duptrx0001")).rejects.toMatchObject({ field: "transactionId" });
  });

  it("allows only one of two simultaneous submissions", async () => {
    const reg = await newRegistration("07");
    const results = await Promise.allSettled([
      pay(reg.registrationCode, "07", "RACE000001"),
      pay(reg.registrationCode, "07", "RACE000002"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db().payment.count({ where: { registrationId: reg.id } })).toBe(1);
  });

  it("rejects a method the admin has not activated", async () => {
    const reg = await newRegistration("08");
    await expect(pay(reg.registrationCode, "08", "NAGAD00001", "NAGAD")).rejects.toMatchObject({ field: "provider" });
  });

  it("rejects a wrong phone even with a valid code", async () => {
    const reg = await newRegistration("09");
    await expect(
      submitManualPayment(
        paymentSubmitSchema.parse({
          code: reg.registrationCode,
          phone: "01700000099",
          provider: "BKASH",
          transactionId: "WRONGPHONE1",
          senderNumber: "01811111111",
        }),
      ),
    ).rejects.toBeInstanceOf(PaymentError);
    expect(await db().payment.count({ where: { registrationId: reg.id } })).toBe(0);
  });

  it("lets the member resubmit after an admin rejected the payment", async () => {
    const reg = await newRegistration("10");
    await pay(reg.registrationCode, "10", "FIRST00001");
    await db().payment.updateMany({
      where: { registrationId: reg.id },
      data: { status: "FAILED", rejectionReason: "TrxID not found" },
    });
    const before = toStatusView((await findOwnRegistration(reg.registrationCode, PREFIX + "10"))!);
    expect(before.canPay).toBe(true);
    expect(before.latestPayment?.rejectionReason).toBe("TrxID not found");
    const after = await pay(reg.registrationCode, "10", "SECOND0001");
    expect(after.latestPayment?.status).toBe("PENDING");
  });

  it("refuses payment for a registration that is already confirmed", async () => {
    const reg = await newRegistration("11", "1");
    await db().registration.update({ where: { id: reg.id }, data: { status: "CONFIRMED" } });
    await expect(pay(reg.registrationCode, "11", "CONFIRMED1")).rejects.toBeInstanceOf(PaymentError);
  });
});

describe("paymentSubmitSchema", () => {
  const base = { code: "RU26-ABCDEF", phone: "01712345678", transactionId: "9A7B6C5D4E", senderNumber: "01811111111" };
  it("does not accept gateway providers for manual payment", () => {
    expect(paymentSubmitSchema.safeParse({ ...base, provider: "SSLCOMMERZ" }).success).toBe(false);
  });
  it("requires a valid sender mobile for wallets", () => {
    expect(paymentSubmitSchema.safeParse({ ...base, provider: "BKASH", senderNumber: "12" }).success).toBe(false);
  });
  it("rejects transaction IDs with odd characters", () => {
    expect(paymentSubmitSchema.safeParse({ ...base, provider: "BKASH", transactionId: "<script>1" }).success).toBe(false);
  });
});
