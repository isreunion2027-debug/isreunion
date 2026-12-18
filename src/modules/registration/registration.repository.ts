import "server-only";
import { db } from "@/lib/db";
import { Prisma, RegistrationStatus } from "@/generated/prisma/client";

/** Statuses that "occupy" a phone number — a new registration is blocked while one of these exists. */
const ACTIVE_STATUSES = [RegistrationStatus.PENDING, RegistrationStatus.CONFIRMED];

/** Fresh (uncached) settings — the registration rules must use the live values. */
export async function getRegistrationSettings() {
  return db().eventSettings.findUnique({
    where: { id: 1 },
    select: { feePerPerson: true, maxGuests: true, registrationOpen: true, registrationDeadline: true },
  });
}

export async function hasActiveRegistration(phone: string): Promise<boolean> {
  const found = await db().registration.findFirst({
    where: { phone, status: { in: ACTIVE_STATUSES } },
    select: { id: true },
  });
  return found !== null;
}

export type NewRegistration = {
  registrationCode: string;
  name: string;
  batch: string;
  department: string;
  phone: string;
  email?: string;
  guestCount: number;
  feePerPerson: number;
  totalAmount: number;
  photoPath?: string;
};

export class DuplicatePhoneError extends Error {}

/**
 * Create the registration atomically.
 * A transaction-scoped advisory lock on the phone number serialises concurrent submissions
 * (double-click, two tabs), so the duplicate check and the insert cannot race.
 */
export async function createRegistration(data: NewRegistration) {
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${"registration:" + data.phone}))`;

    const existing = await tx.registration.findFirst({
      where: { phone: data.phone, status: { in: ACTIVE_STATUSES } },
      select: { id: true },
    });
    if (existing) throw new DuplicatePhoneError();

    return tx.registration.create({
      data,
      select: { id: true, registrationCode: true, name: true, guestCount: true, totalAmount: true },
    });
  });
}

export function isUniqueViolation(error: unknown, field: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002" &&
    JSON.stringify(error.meta ?? {}).includes(field)
  );
}
