import "server-only";
import { db } from "@/lib/db";
import type { PaymentProvider } from "@/generated/prisma/client";
import { MANUAL_PROVIDERS } from "@/modules/payment/payment.validation";

export async function getEventSettingsForAdmin() {
  return db().eventSettings.findUniqueOrThrow({ where: { id: 1 } });
}

export async function updateEventSettings(
  adminId: string,
  data: {
    eventName: string;
    tagline: string | null;
    eventDate: Date;
    venue: string;
    contactPhone: string | null;
    contactEmail: string | null;
  },
) {
  const before = await getEventSettingsForAdmin();
  await db().eventSettings.update({ where: { id: 1 }, data: { ...data, updatedById: adminId } });
  return diff(before, data);
}

/**
 * Fee changes apply to NEW registrations only: every registration stores its own fee snapshot,
 * so members who already registered keep the amount they were shown.
 */
export async function updateFeeSettings(
  adminId: string,
  data: { feePerPerson: number; maxGuests: number; registrationOpen: boolean; registrationDeadline: Date | null },
) {
  const before = await getEventSettingsForAdmin();
  await db().eventSettings.update({ where: { id: 1 }, data: { ...data, updatedById: adminId } });
  return diff(before, data);
}

export async function listPaymentMethodsForAdmin() {
  const rows = await db().paymentMethod.findMany({
    where: { provider: { in: [...MANUAL_PROVIDERS] } },
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
  });
  return rows;
}

export async function updatePaymentMethod(data: {
  provider: PaymentProvider;
  label: string;
  accountNumber: string;
  accountName: string | null;
  accountType: string | null;
  instructions: string | null;
  sortOrder: number;
  isActive: boolean;
}) {
  const before = await db().paymentMethod.findUnique({ where: { provider: data.provider } });
  await db().paymentMethod.upsert({
    where: { provider: data.provider },
    update: data,
    create: data,
  });
  return diff(before ?? {}, data);
}

/** Old → new values of changed fields, for the audit log. */
function diff(before: Record<string, unknown>, after: Record<string, unknown>) {
  const changes: Record<string, { from: string | null; to: string | null }> = {};
  const show = (v: unknown) => (v === null || v === undefined ? null : v instanceof Date ? v.toISOString() : String(v));
  for (const [k, v] of Object.entries(after)) {
    if (show(before[k]) !== show(v)) changes[k] = { from: show(before[k]), to: show(v) };
  }
  return changes;
}
