import { z } from "zod";
import { normalizeBdPhone } from "@/lib/utils";

/**
 * Registration form rules — shared by the browser (React Hook Form, for instant feedback)
 * and the server action (the real check). The photo is validated separately on the server
 * (size, magic bytes, decode) because a File cannot be trusted from its name or MIME type.
 *
 * guestCount's upper bound here is a hard cap; the server also enforces the admin's `maxGuests`.
 */
export const GUEST_COUNT_HARD_MAX = 10;

const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${label} দিন`)
    .max(max, `${label} সর্বোচ্চ ${max} অক্ষর`)
    // No control characters or angle brackets (names are later drawn on the photo card)
    .regex(/^[^<>\u0000-\u001f\u007f]*$/, `${label}-এ অবৈধ চিহ্ন আছে`);

export const registrationSchema = z.object({
  name: text("নাম", 2, 80),
  batch: text("ব্যাচ / সেশন", 2, 20),
  department: text("বিভাগ", 2, 80),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const phone = normalizeBdPhone(v);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)" });
        return z.NEVER;
      }
      return phone;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .refine((v) => v === "" || z.email().safeParse(v).success, "সঠিক ইমেইল দিন")
    .transform((v) => (v === "" ? undefined : v)),
  guestCount: z.coerce
    .number<string | number>()
    .int()
    .min(1, "কমপক্ষে ১ জন")
    .max(GUEST_COUNT_HARD_MAX, "অতিথি সংখ্যা বেশি"),
  // Honeypot: hidden field that real people leave empty
  website: z.string().max(0).optional().default(""),
});

export type RegistrationInput = z.input<typeof registrationSchema>;
export type RegistrationData = z.output<typeof registrationSchema>;
