/**
 * Integration tests against the LOCAL development database (prisma dev).
 * Uses phone numbers 0199900000x and deletes them afterwards. Never point this at production.
 */
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { registerMember } from "@/modules/registration/registration.service";
import { RegistrationError } from "@/modules/registration/registration.types";
import { registrationSchema } from "@/modules/registration/registration.validation";
import { deletePhoto, readPhoto } from "@/server/services/storage.service";

const TEST_PHONE_PREFIX = "0199900000";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Integration tests may only run against a local database");
}

const input = (phoneSuffix: string, guestCount = "1") =>
  registrationSchema.parse({
    name: "Test Member",
    batch: "2015-16",
    department: "CSE",
    phone: TEST_PHONE_PREFIX + phoneSuffix,
    email: "",
    guestCount,
    website: "",
  });

async function cleanup() {
  const where = { phone: { startsWith: TEST_PHONE_PREFIX } };
  const rows = await db().registration.findMany({ where, select: { photoPath: true } });
  for (const r of rows) if (r.photoPath) await deletePhoto(r.photoPath);
  await db().registration.deleteMany({ where });
}

let original: { feePerPerson: number; maxGuests: number; registrationOpen: boolean } | null;

beforeAll(async () => {
  original = await db().eventSettings.findUnique({
    where: { id: 1 },
    select: { feePerPerson: true, maxGuests: true, registrationOpen: true },
  });
  await cleanup();
});

beforeEach(async () => {
  await db().eventSettings.update({ where: { id: 1 }, data: { feePerPerson: 1000, maxGuests: 4, registrationOpen: true } });
});

afterAll(async () => {
  await cleanup();
  if (original) await db().eventSettings.update({ where: { id: 1 }, data: original });
  await db().$disconnect();
});

describe("registerMember", () => {
  it("creates a PENDING registration with a server-computed amount", async () => {
    const reg = await registerMember(input("1", "3"), null);
    expect(reg.registrationCode).toMatch(/^RU26-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
    expect(reg.totalAmount).toBe(3000);
    const row = await db().registration.findUniqueOrThrow({ where: { id: reg.id } });
    expect(row.status).toBe("PENDING");
    expect(row.feePerPerson).toBe(1000);
  });

  it("blocks a second registration with the same phone", async () => {
    await registerMember(input("2"), null);
    await expect(registerMember(input("2"), null)).rejects.toBeInstanceOf(RegistrationError);
  });

  it("allows only one of two simultaneous submissions (double click)", async () => {
    const results = await Promise.allSettled([registerMember(input("3"), null), registerMember(input("3"), null)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db().registration.count({ where: { phone: TEST_PHONE_PREFIX + "3" } })).toBe(1);
  });

  it("enforces the admin's guest limit", async () => {
    await db().eventSettings.update({ where: { id: 1 }, data: { maxGuests: 2 } });
    await expect(registerMember(input("4", "3"), null)).rejects.toThrow(/সর্বোচ্চ 2 জন/);
  });

  it("refuses when registration is closed", async () => {
    await db().eventSettings.update({ where: { id: 1 }, data: { registrationOpen: false } });
    await expect(registerMember(input("5"), null)).rejects.toThrow(/বন্ধ/);
  });

  it("stores the photo privately as WebP", async () => {
    const jpg = await sharp({ create: { width: 300, height: 300, channels: 3, background: "#101d35" } })
      .jpeg()
      .toBuffer();
    const reg = await registerMember(input("6"), new File([new Uint8Array(jpg)], "me.jpg", { type: "image/jpeg" }));
    const row = await db().registration.findUniqueOrThrow({ where: { id: reg.id } });
    expect(row.photoPath).toMatch(/^registrations\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/);
    const stored = await readPhoto(row.photoPath!);
    expect((await sharp(stored!).metadata()).format).toBe("webp");
  });

  it("does not save anything when the photo is invalid", async () => {
    const fake = new File(["<svg></svg>"], "x.png", { type: "image/png" });
    await expect(registerMember(input("7"), fake)).rejects.toBeInstanceOf(RegistrationError);
    expect(await db().registration.count({ where: { phone: TEST_PHONE_PREFIX + "7" } })).toBe(0);
  });
});
