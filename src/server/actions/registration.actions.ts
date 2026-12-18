"use server";

import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/security";
import { registerMember } from "@/modules/registration/registration.service";
import { RegistrationError, type RegisterResult } from "@/modules/registration/registration.types";
import { registrationSchema } from "@/modules/registration/registration.validation";

const GENERIC_ERROR = "রেজিস্ট্রেশন সম্পন্ন করা যায়নি। একটু পরে আবার চেষ্টা করুন।";

/**
 * Public registration endpoint.
 * Server Actions are reachable by direct POST, so this function treats every input as hostile:
 * rate limit → validate → business rules in the service → return only safe fields.
 */
export async function registerAction(formData: FormData): Promise<RegisterResult> {
  const ip = await getClientIp();
  const limited = await rateLimit("register", ip);
  if (!limited.success) {
    return {
      ok: false,
      error: `অনেকবার চেষ্টা করা হয়েছে। ${Math.ceil(limited.retryAfterSec / 60)} মিনিট পর আবার চেষ্টা করুন।`,
    };
  }

  const str = (key: string) => {
    const v = formData.get(key);
    return typeof v === "string" ? v : "";
  };

  const parsed = registrationSchema.safeParse({
    name: str("name"),
    batch: str("batch"),
    department: str("department"),
    phone: str("phone"),
    email: str("email"),
    guestCount: str("guestCount"),
    website: str("website"),
  });

  if (!parsed.success) {
    const fieldErrors: NonNullable<Extract<RegisterResult, { ok: false }>["fieldErrors"]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "website") return { ok: false, error: GENERIC_ERROR }; // bot filled the honeypot
      if (typeof key === "string" && !(key in fieldErrors)) {
        fieldErrors[key as keyof typeof fieldErrors] = issue.message;
      }
    }
    return { ok: false, error: "ফর্মের তথ্যগুলো আবার দেখুন।", fieldErrors };
  }

  const photoEntry = formData.get("photo");
  const photo = photoEntry instanceof File && photoEntry.size > 0 ? photoEntry : null;

  try {
    const reg = await registerMember(parsed.data, photo);
    logger.info("registration created", { registrationId: reg.id });
    return {
      ok: true,
      registrationCode: reg.registrationCode,
      name: reg.name,
      guestCount: reg.guestCount,
      totalAmount: reg.totalAmount,
    };
  } catch (error) {
    if (error instanceof RegistrationError) {
      return {
        ok: false,
        error: error.message,
        fieldErrors: error.field ? { [error.field]: error.message } : undefined,
      };
    }
    logger.error("registration failed", { error: String(error) });
    return { ok: false, error: GENERIC_ERROR };
  }
}
