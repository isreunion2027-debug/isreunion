import { z } from "zod";
import { normalizeBdPhone } from "@/lib/utils";

/** Methods a member can choose for MANUAL payment. SSLCOMMERZ is gateway-only and never accepted here. */
export const MANUAL_PROVIDERS = ["BKASH", "NAGAD", "ROCKET", "BANK"] as const;
export type ManualProvider = (typeof MANUAL_PROVIDERS)[number];
export const MOBILE_WALLETS: readonly ManualProvider[] = ["BKASH", "NAGAD", "ROCKET"];

const phone = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const p = normalizeBdPhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)" });
      return z.NEVER;
    }
    return p;
  });

export const registrationCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^RU26-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/, "সঠিক Registration Code দিন (যেমন RU26-7KX9QD)");

/** Looking up a registration always needs BOTH the code and the phone number. */
export const lookupSchema = z.object({
  code: registrationCodeSchema,
  phone,
});

export const paymentSubmitSchema = z
  .object({
    code: registrationCodeSchema,
    phone,
    provider: z.enum(MANUAL_PROVIDERS, "পেমেন্ট পদ্ধতি নির্বাচন করুন"),
    transactionId: z
      .string()
      .transform((v) => v.replace(/\s+/g, "").toUpperCase())
      .pipe(
        z
          .string()
          .min(6, "সঠিক Transaction ID দিন")
          .max(30, "Transaction ID অনেক লম্বা")
          .regex(/^[A-Z0-9-]+$/, "Transaction ID-তে শুধু ইংরেজি অক্ষর ও সংখ্যা থাকবে"),
      ),
    senderNumber: z.string().trim().max(40),
  })
  .superRefine((v, ctx) => {
    if (MOBILE_WALLETS.includes(v.provider)) {
      if (!normalizeBdPhone(v.senderNumber)) {
        ctx.addIssue({ code: "custom", path: ["senderNumber"], message: "যে নম্বর থেকে টাকা পাঠিয়েছেন সেটি দিন" });
      }
    } else if (v.senderNumber.length < 3 || /[<>\u0000-\u001f]/.test(v.senderNumber)) {
      ctx.addIssue({ code: "custom", path: ["senderNumber"], message: "যে অ্যাকাউন্ট থেকে টাকা পাঠিয়েছেন সেটির নাম/নম্বর দিন" });
    }
  })
  .transform((v) => ({
    ...v,
    senderNumber: MOBILE_WALLETS.includes(v.provider) ? normalizeBdPhone(v.senderNumber)! : v.senderNumber,
  }));

export type LookupInput = z.input<typeof lookupSchema>;
export type PaymentSubmitInput = z.input<typeof paymentSubmitSchema>;
export type PaymentSubmitData = z.output<typeof paymentSubmitSchema>;
