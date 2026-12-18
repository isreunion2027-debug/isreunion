import { z } from "zod";
import { ROLES } from "@/modules/authentication/permissions";
import { MANUAL_PROVIDERS, MOBILE_WALLETS } from "@/modules/payment/payment.validation";
import { normalizeBdPhone } from "@/lib/utils";

/**
 * Validation for every admin form. Server Actions parse FormData with these — never trust the browser.
 * Dates from `<input type="datetime-local">` have no timezone; they are read as Bangladesh time (+06:00, no DST).
 */

const id = z.string().trim().min(1).max(64);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

/** "2026-12-20T09:00" (Dhaka) → Date */
export const dhakaDateTime = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "সঠিক তারিখ ও সময় দিন")
  .transform((v, ctx) => {
    const d = new Date(`${v}:00+06:00`);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "সঠিক তারিখ ও সময় দিন" });
      return z.NEVER;
    }
    return d;
  });

/** Date → "2026-12-20T09:00" in Dhaka time, for datetime-local inputs. */
export function toDhakaInputValue(date: Date | null | undefined): string {
  if (!date) return "";
  return new Date(date.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

/** Browsers send "on" for a ticked checkbox and nothing at all for an unticked one. */
const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

// ── Payments ────────────────────────────────────────────────

export const verifyPaymentSchema = z.object({ paymentId: id });

export const rejectPaymentSchema = z.object({
  paymentId: id,
  reason: z.string().trim().min(5, "কারণ লিখুন (কমপক্ষে ৫ অক্ষর)").max(300, "কারণ ৩০০ অক্ষরের মধ্যে লিখুন"),
});

export const refundSchema = z.object({
  paymentId: id,
  amount: z.coerce.number().int("পুরো টাকায় লিখুন").min(1, "পরিমাণ দিন").max(10_000_000),
  reason: z.string().trim().min(5, "কারণ লিখুন (কমপক্ষে ৫ অক্ষর)").max(300),
  reference: optionalText(64),
});

export const PAYMENT_FILTERS = ["PENDING", "PAID", "FAILED", "REFUNDED", "ALL"] as const;
export type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

// ── Registrations ───────────────────────────────────────────

export const closeRegistrationSchema = z.object({
  registrationId: id,
  status: z.enum(["CANCELLED", "REJECTED"]),
  reason: z.string().trim().min(5, "কারণ লিখুন (কমপক্ষে ৫ অক্ষর)").max(300),
});

export const REGISTRATION_FILTERS = ["ALL", "PENDING", "CONFIRMED", "CANCELLED", "REJECTED"] as const;
export type RegistrationFilter = (typeof REGISTRATION_FILTERS)[number];

/** Free-text admin search: code, phone, name or TrxID. */
export const searchSchema = z
  .string()
  .trim()
  .max(64)
  .catch("")
  .transform((v) => v.replace(/[%_\\]/g, ""));

export const pageSchema = z.coerce.number().int().min(1).max(10_000).catch(1);

// ── Settings ────────────────────────────────────────────────

export const eventSettingsSchema = z.object({
  eventName: z.string().trim().min(3, "ইভেন্টের নাম দিন").max(120),
  tagline: optionalText(200),
  eventDate: dhakaDateTime,
  venue: z.string().trim().min(3, "ভেন্যু দিন").max(200),
  contactPhone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === "") return null;
      const p = normalizeBdPhone(v);
      if (!p) {
        ctx.addIssue({ code: "custom", message: "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)" });
        return z.NEVER;
      }
      return p;
    }),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v, ctx) => {
      if (v === "") return null;
      if (!z.email().safeParse(v).success) {
        ctx.addIssue({ code: "custom", message: "সঠিক ইমেইল দিন" });
        return z.NEVER;
      }
      return v;
    }),
});

export const feeSettingsSchema = z.object({
  feePerPerson: z.coerce.number().int("পুরো টাকায় লিখুন").min(0, "০ বা তার বেশি").max(100_000),
  maxGuests: z.coerce.number().int().min(1, "কমপক্ষে ১").max(20, "সর্বোচ্চ ২০"),
  registrationOpen: checkbox,
  registrationDeadline: z.union([z.literal("").transform(() => null), dhakaDateTime]),
});

export const paymentMethodSchema = z
  .object({
    provider: z.enum(MANUAL_PROVIDERS),
    label: z.string().trim().min(2).max(40),
    accountNumber: z.string().trim().min(1, "নম্বর দিন").max(64),
    accountName: optionalText(80),
    accountType: optionalText(40),
    instructions: optionalText(500),
    sortOrder: z.coerce.number().int().min(0).max(99),
    isActive: checkbox,
  })
  .transform((v, ctx) => {
    if (MOBILE_WALLETS.includes(v.provider)) {
      const p = normalizeBdPhone(v.accountNumber);
      if (!p) {
        if (v.isActive) {
          ctx.addIssue({ code: "custom", path: ["accountNumber"], message: "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)" });
          return z.NEVER;
        }
        return v; // inactive placeholder like "NOT SET" is allowed
      }
      return { ...v, accountNumber: p };
    }
    if (v.isActive && /not\s*set/i.test(v.accountNumber)) {
      ctx.addIssue({ code: "custom", path: ["accountNumber"], message: "আসল account নম্বর দিন" });
      return z.NEVER;
    }
    return v;
  });

// ── Admin users ─────────────────────────────────────────────

export const createAdminSchema = z.object({
  name: z.string().trim().min(2, "নাম দিন").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("সঠিক ইমেইল দিন")),
  role: z.enum(ROLES),
});

export const changeRoleSchema = z.object({ userId: id, role: z.enum(ROLES) });
export const userIdSchema = z.object({ userId: id });
export const disableUserSchema = z.object({
  userId: id,
  reason: z.string().trim().min(3, "কারণ লিখুন").max(200),
});

// ── Helpers ─────────────────────────────────────────────────

/** FormData → plain object of strings (files are ignored), for zod parsing. */
export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

/** First error message per field, for showing next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
